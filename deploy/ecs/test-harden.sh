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
echo sample | gzip > "$t/backups/studyflow-1.sql.gz"
echo 'sshd: /usr/sbin/sshd -D [listener]' > "$t/cmd"
ssh-keygen -q -t ed25519 -N '' -f "$t/key"
sed -e '/^\[\[ \$EUID/d' -e "s|/etc/ssh|$t/ssh|g;s|/var/lib/studyflow-ssh|$t/state|g;s|/var/spool/cron/crontabs|$t/cron|g;s|/etc/crontab /etc/cron.d/\\*||g;s|/home/studyflow/studyflow/deploy/ecs/backups|$t/backups|g" \
    -e 's|/proc/$pid/cmdline|'"$t"'/cmd|' "$(dirname "$0")/harden.sh" > "$t/run"
sshd() { /usr/sbin/sshd -h "$t/key" -f "$t/ssh/sshd_config" "$@"; }
systemctl() {
  case $1 in
    show) [[ $2 == --no-pager && $SYSTEMD_PAGER == cat ]] || return 1; echo 123 ;;
    reload) if [[ -f $t/fail ]]; then rm "$t/fail"; return 1; fi ;;
    is-active|stop) : ;;
    *) return 1 ;;
  esac
}
systemd-run() { [[ ! -f $t/no_timer ]]; }
# Run the actual inspect format under strict missing-key semantics.
cat > "$t/render.go" <<'GO'
package main
import ("os"; "text/template")
func main() {
  state := map[string]any{"StartedAt":os.Args[2], "Status":os.Args[3]}
  if os.Args[4] != "missing" { state["Health"]=map[string]any{"Status":os.Args[4]} }
  tmpl := template.Must(template.New("inspect").Option("missingkey=error").Parse(os.Args[1]))
  if err:=tmpl.Execute(os.Stdout, map[string]any{"Id":"abc","State":state}); err!=nil { panic(err) }
}
GO
go build -o "$t/render" "$t/render.go"
docker() {
  local h=healthy state=running
  case $1 in
    ps) case ${4:-} in
      *=db) echo a ;; *=backend) echo b ;; *=nginx) echo c ;; *) echo ports ;;
    esac ;;
    inspect)
      case $4 in
        a) h=${DB:-healthy} ;;
        b) h=${BACKEND:-healthy} ;;
        c) h=${NGINX:-missing}; state=${STATE:-running} ;;
        *) return 1 ;;
      esac
      "$t/render" "$3" "${START:-1}" "$state" "$h" ;;
    *) return 1 ;;
  esac
}
ufw() { [[ $* == 'status verbose' ]]; }
ss() { echo 'LISTEN 0 10 *:2222 sshd'; }
curl() { [[ -z ${NO_TLS:-} ]] || return 1; echo '{"status":"ok"}'; }
export -f sshd systemctl systemd-run docker ufw ss curl
a='192.0.2.1 51234 192.0.2.2 2222'
b='192.0.2.1 51235 192.0.2.2 2222'
run() { bash "$t/run" "$@" >"$t/log" 2>&1 || { cat "$t/log"; return 1; }; }
reject() { if run "$@" >/dev/null; then echo "unexpected success $*"; exit 1; fi; }
clean() { [[ ! -e $t/state/active && ! -e $t/ssh/sshd_config.d/00-studyflow-key-only.conf ]]; }
apply=(apply "$a" --key-tested)
run check "$a"
grep -q 'nginx abc 1 running absent' "$t/log"
NGINX=healthy run check "$a"
DB=missing reject check "$a"
BACKEND=missing reject check "$a"
DB=unhealthy reject check "$a"
BACKEND=starting reject check "$a"
NGINX=unhealthy reject check "$a"
STATE=exited reject check "$a"
NO_TLS=1 reject check "$a"
echo broken > "$t/backups/studyflow-2.sql.gz"
touch -d '1 minute ago' "$t/backups/studyflow-1.sql.gz"
reject check "$a"
rm "$t/backups/studyflow-2.sql.gz"
touch -d '2 days ago' "$t/backups/studyflow-1.sql.gz"
reject check "$a"
touch "$t/backups/studyflow-1.sql.gz"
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
echo 'PASS: strict Docker template, pager, TLS, backups, preflight, guards, timer, reload, Match, session, container drift, rollback, confirmation'
