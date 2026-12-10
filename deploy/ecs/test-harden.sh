#!/usr/bin/env bash
# Non-root fixture. Real OpenSSH parser, simulated OS and network.
set -euo pipefail
[[ $EUID != 0 ]] || exit 1
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
export t SUDO_USER=studyflow
mkdir -p "$t/ssh/sshd_config.d" "$t/cron" "$t/backups"
echo "Include $t/ssh/sshd_config.d/*.conf" > "$t/ssh/sshd_config"
echo 'PasswordAuthentication yes' > "$t/ssh/sshd_config.d/50-cloud-init.conf"
echo '15 3 * * * backup-db.sh' > "$t/cron/jobs"
echo '25 4 * * * certbot-renew.sh' >> "$t/cron/jobs"
echo sample > "$t/backups/studyflow-1.sql.gz"
echo 'sshd: /usr/sbin/sshd -D [listener]' > "$t/cmd"
ssh-keygen -q -t ed25519 -N '' -f "$t/key"
sed -e '/^\[\[ \$EUID/d' -e "s|/etc/ssh|$t/ssh|g;s|/var/lib/studyflow-ssh|$t/state|g;s|/var/spool/cron/crontabs|$t/cron|g;s|/etc/crontab /etc/cron.d/\\*||g;s|/home/studyflow/studyflow/deploy/ecs/backups|$t/backups|g" \
    -e 's|/proc/$pid/cmdline|'"$t"'/cmd|' "$(dirname "$0")/harden.sh" > "$t/run"
sshd() { /usr/sbin/sshd -h "$t/key" -f "$t/ssh/sshd_config" "$@"; }
systemctl() {
  case $1 in
    show) echo 123 ;;
    reload) if [[ -f $t/fail ]]; then rm "$t/fail"; return 1; fi ;;
    is-active|stop) : ;;
    *) return 1 ;;
  esac
}
systemd-run() { [[ ! -f $t/no_timer ]]; }
docker() {
  case $1 in
    ps) echo abc ;;
    inspect) echo "abc ${START:-1} healthy" ;;
    *) return 1 ;;
  esac
}
ufw() { [[ $* == 'status verbose' ]]; }
ss() { echo 'LISTEN 0 10 *:2222 sshd'; }
curl() { echo '{"status":"ok"}'; }
export -f sshd systemctl systemd-run docker ufw ss curl
a='192.0.2.1 51234 192.0.2.2 2222'
b='192.0.2.1 51235 192.0.2.2 2222'
run() { bash "$t/run" "$@" >"$t/log" 2>&1 || { cat "$t/log"; return 1; }; }
reject() { if run "$@" >/dev/null; then echo "unexpected success $*"; exit 1; fi; }
clean() { [[ ! -e $t/state/active && ! -e $t/ssh/sshd_config.d/00-studyflow-key-only.conf ]]; }
apply=(apply "$a" --key-tested)
run check "$a"
[[ ! -d $t/state ]]
reject apply "$a"
touch "$t/no_timer"
reject "${apply[@]}"
clean
rm "$t/no_timer"
touch "$t/fail"
reject "${apply[@]}"
clean
echo 'Match User studyflow' >> "$t/ssh/sshd_config"
echo ' PasswordAuthentication yes' >> "$t/ssh/sshd_config"
reject "${apply[@]}"
grep -q 'ineffective PasswordAuthentication' "$t/log"
clean
sed -i '2,$d' "$t/ssh/sshd_config"
run "${apply[@]}"
old=$(cat "$t/state/active")
reject confirm "$a"
START=2 reject confirm "$b"
run rollback "$old"
clean
run "${apply[@]}"
reject rollback "$old"
run confirm "$b"
run rollback "$(cat "$t/state/active")"
[[ -f $t/state/active ]]
run rollback
clean
grep -qx 'PasswordAuthentication yes' "$t/ssh/sshd_config.d/50-cloud-init.conf"
echo 'PASS: preflight, guards, timer, reload, Match, session, container drift, rollback, confirmation'
