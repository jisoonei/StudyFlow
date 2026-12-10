#!/usr/bin/env bash
# 云端巡检：磁盘/内存、容器健康、证书剩余天数、备份新鲜度
# 用法：cron 每日调用 bash deploy/ecs/quota-check.sh；异常时退出码非 0
# 注意：试用剩余时长/余额需在阿里云控制台查看（脚本不持有 AccessKey）
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"
COMPOSE=(docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml)

WARN=0
say() { echo "$(date '+%F %T') $*"; }
warn() { echo "$(date '+%F %T') [WARN] $*"; WARN=1; }

say "== 磁盘 =="
DISK_PCT="$(df / | awk 'NR==2 {gsub("%","",$5); print $5}')"
say "根分区已用 ${DISK_PCT}%"
[ "$DISK_PCT" -ge 80 ] && warn "磁盘使用率 ${DISK_PCT}% ≥ 80%"

say "== 内存 =="
free -m | awk 'NR==2 {printf "已用 %s MB / 共 %s MB\n", $3, $2}'

say "== 容器 =="
"${COMPOSE[@]}" ps --format '{{.Service}} {{.Status}}' 2>/dev/null
# 只有明确 exited/unhealthy 才算异常（nginx 无 healthcheck，显示 Up 属正常）
BAD="$("${COMPOSE[@]}" ps --format '{{.Status}}' 2>/dev/null | grep -Eic 'unhealthy|exited|restarting' || true)"
[ "${BAD:-0}" -gt 0 ] && warn "有 $BAD 个服务状态异常"

say "== 证书 =="
END="$(echo | openssl s_client -connect 127.0.0.1:443 -servername api.linnai.online 2>/dev/null \
  | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)"
if [ -n "$END" ]; then
  END_TS="$(date -d "$END" +%s)"
  DAYS=$(( (END_TS - $(date +%s)) / 86400 ))
  say "证书剩余 ${DAYS} 天（到期 $END）"
  [ "$DAYS" -le 30 ] && warn "证书剩余 ${DAYS} 天，检查续期任务"
else
  warn "无法读取证书到期时间"
fi

say "== 备份新鲜度 =="
LATEST="$(ls -1t deploy/ecs/backups/studyflow-*.sql.gz 2>/dev/null | head -1)"
if [ -n "$LATEST" ]; then
  AGE_H=$(( ( $(date +%s) - $(stat -c %Y "$LATEST") ) / 3600 ))
  say "最新备份 $(basename "$LATEST")，${AGE_H} 小时前"
  [ "$AGE_H" -ge 48 ] && warn "备份已 ${AGE_H} 小时未更新"
else
  warn "没有找到备份文件"
fi

say "== 提醒 =="
say "试用额度与到期时间请在阿里云控制台查看；到期前 2 周按 docs/DEPLOY.md §9.8 决策"
exit "$WARN"
