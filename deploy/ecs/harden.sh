#!/usr/bin/env bash
# Ubuntu StudyFlow ECS. See docs/DEPLOY.md. Never run the legacy no-argument command.
set -Eeuo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C SYSTEMD_PAGER=cat
umask 077
fail() { echo "STOP: $*" >&2; exit 1; }
[[ $EUID == 0 ]] || fail "sudo required"
self=$(realpath "$0")
cd /
base=/var/lib/studyflow-ssh
conf=/etc/ssh/sshd_config.d/00-studyflow-key-only.conf
mode=${1:-check}
policy() {
  cat <<'EOF'
PubkeyAuthentication yes
AuthenticationMethods publickey
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
}
undo() {
  [[ -f $base/active ]] || fail "no managed change"
  [[ $(cat "$base/active") == "$id" ]] || fail "different transaction"
  if [[ -e $conf || -L $conf ]]; then
    [[ ! -L $conf ]] && cmp -s "$conf" "$dir/policy" || fail "file changed externally, inspect $conf"
    rm -- "$conf" || fail "cannot remove $conf"
  fi
  sshd -t && systemctl reload ssh.service && systemctl is-active --quiet ssh.service ||
    fail "rollback reload failed, keep session open and inspect journalctl -u ssh"
  rm "$base/active" || fail "cannot clear active state"
  systemctl stop "$unit.timer" 2>/dev/null || :
  echo "Rolled back $id"
}
context() {
  [[ ${SUDO_USER:-} == studyflow ]] || fail "use studyflow via SSH"
  read -r src sport dst port extra <<< "${2:-}"
  [[ $src =~ ^[a-fA-F0-9.:]+$ && $dst =~ ^[a-fA-F0-9.:]+$ && $sport =~ ^[0-9]+$ && $port =~ ^[0-9]+$ && -z $extra ]] ||
    fail 'pass "$SSH_CONNECTION" as second argument'
  spec="host=$src,addr=$src,laddr=$dst,lport=$port"
}
effective() {
  local user value entry
  sshd -t
  for user in global studyflow root; do
    if [[ $user == global ]]; then value=$(sshd -T)
    else value=$(sshd -T -C "user=$user,$spec"); fi
    echo "[$user]"
    grep -E '^(port|pubkeyauthentication|passwordauthentication|kbdinteractiveauthentication|permitrootlogin|hostbasedauthentication|kerberosauthentication|gssapiauthentication|permitemptypasswords|authenticationmethods|usedns|allowusers|denyusers|allowgroups|denygroups|forcecommand) ' <<< "$value"
    grep -qx 'usedns no' <<< "$value" || fail "review Match Host manually"
    if [[ $1 == strict ]]; then
      while read -r entry; do
        grep -Fqx "${entry,,}" <<< "$value" || fail "$user: ineffective $entry"
      done < <(policy)
    elif [[ $user != root ]]; then
      grep -Eq '^authenticationmethods (any|publickey)$' <<< "$value" || fail "review existing MFA"
    fi
  done
}
health() {
  local service ids info jobs body status health_state latest
  systemctl is-active --quiet docker.service
  systemctl is-active --quiet cron.service
  for service in db backend nginx; do
    ids=$(docker ps -q --filter "label=com.docker.compose.service=$service")
    [[ $ids =~ ^[a-f0-9]+$ ]] || fail "expected one running $service"
    info=$(docker inspect --format '{{.Id}} {{.State.StartedAt}} {{.State.Status}} {{with index .State "Health"}}{{.Status}}{{else}}absent{{end}}' "$ids")
    read -r _ _ status health_state <<< "$info"
    [[ $status == running ]] || fail "$service status=$status"
    [[ $health_state == healthy || ( $service == nginx && $health_state == absent ) ]] ||
      fail "$service health=$health_state"
    echo "$service $info"
  done
  body=$(curl -q --noproxy '*' --resolve api.linnai.online:443:127.0.0.1 -fsS --max-time 10 https://api.linnai.online/api/v1/health)
  grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"' <<< "$body" || fail "HTTPS health"
  jobs=$(cat /var/spool/cron/crontabs/* /etc/crontab /etc/cron.d/* 2>/dev/null | grep -E '^[[:space:]]*[0-9].*(backup-db|certbot-renew|quota-check)\.sh' || :)
  grep -Eq '^[[:space:]]*15[[:space:]]+0?3[[:space:]].*backup-db\.sh' <<< "$jobs" || fail "03:15 backup cron"
  grep -Eq '^[[:space:]]*25[[:space:]]+0?4[[:space:]].*certbot-renew\.sh' <<< "$jobs" || fail "04:25 renewal cron"
  latest=$(find /home/studyflow/studyflow/deploy/ecs/backups -maxdepth 1 -type f -name 'studyflow-*.sql.gz' -printf '%T@ %p\n' | sort -rn | sed -n '1s/^[^ ]* //p')
  [[ -n $latest && -s $latest ]] || fail "missing or empty latest backup"
  find "$latest" -mmin -2160 -print | grep -q . || fail "stale backup"
  gzip -t -- "$latest" || fail "corrupt backup"
  if [[ $mode == check ]]; then sha256sum "$latest"; fi
  echo "HTTPS OK, recent backup present, job digest:"
  sha256sum <<< "$jobs"
}
verify() {
  systemctl is-active --quiet ssh.service
  cmp "$conf" "$dir/policy"
  effective strict
  health > "$dir/after"
  diff -u "$dir/before" "$dir/after"
}
case "$mode" in
  check|apply|confirm) context "$@" ;;
  rollback) ;;
  *) fail 'use check/apply/confirm "$SSH_CONNECTION" or rollback' ;;
esac
if [[ $mode != check ]]; then
  install -d -m 700 "$base"
  exec 9>"$base/lock"
  flock -w 60 9 || fail busy
  if [[ $mode == apply ]]; then
    [[ ${3:-} == --key-tested ]] || fail "test a fresh key login first"
    [[ ! -e $base/active ]] || fail "already managed"
    id=$(date +%s)-$$
  else
    id=$(cat "$base/active") || fail "no active transaction"
  fi
  dir=$base/$id
  unit=studyflow-ssh-$id
fi
case "$mode" in
  rollback) [[ ${2:-$id} == "$id" ]] || fail stale
    if [[ $# -gt 1 && -f $dir/confirmed ]]; then exit 0; fi
    undo; exit ;;
  confirm)
    [[ ! -f $dir/confirmed && $(cat "$dir/session") != "$2" ]] || fail "use a new SSH session"
    verify
    systemctl is-active --quiet "$unit.timer"
    touch "$dir/confirmed"
    systemctl stop "$unit.timer" || echo "check timer status"
    echo "Confirmed $id"; exit ;;
esac
systemctl is-active --quiet ssh.service
systemctl show --no-pager ssh.service -p ExecStart -p MainPID -p DropInPaths
pid=$(systemctl show --no-pager ssh.service -p MainPID --value)
args=$(tr '\0' ' ' < "/proc/$pid/cmdline")
echo "SSH listener: $args"
[[ $args == *sshd* && ! $args =~ [[:space:]]-[fo] ]] || fail "custom sshd arguments, review manually"
listeners=$(ss -lntp)
grep -E "sshd|:80 |:443 |:$port " <<< "$listeners"
grep -Eq ":$port[[:space:]]" <<< "$listeners" || fail "SSH port not listening"
if command -v ufw >/dev/null; then ufw status verbose; fi
docker ps --format '{{.Names}} {{.Ports}}'
effective before
[[ -d /etc/ssh/sshd_config.d && ! -e $conf && ! -L $conf ]] || fail "check drop-in path"
if [[ $mode == check ]]; then
  health
  echo "Read-only checks passed. Review SSH output, cloud rules and offsite hash separately. No changes made."
  exit
fi
mkdir "$dir"
health > "$dir/before"
cp -a /etc/ssh/sshd_config "$dir/"
cp -a /etc/ssh/sshd_config.d "$dir/"
printf '%s\n' "$2" > "$dir/session"
policy > "$dir/policy"
install -m 700 "$self" "$dir/harden.sh"
systemd-run --unit="$unit" --on-active=10min --timer-property=AccuracySec=1s /bin/bash "$dir/harden.sh" rollback "$id"
systemctl is-active --quiet "$unit.timer"
echo "$id" > "$base/active"
trap 'rc=$?; trap - EXIT; undo; exit "$rc"' EXIT
trap 'exit 1' HUP INT TERM
(set -C; cat "$dir/policy" > "$conf")
effective strict
systemctl reload ssh.service
verify
trap - EXIT HUP INT TERM
echo "Pending $id. Keep this session open. Confirm from a fresh key session within 10 minutes."
