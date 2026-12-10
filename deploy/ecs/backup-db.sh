#!/usr/bin/env bash
# MySQL 每日备份：mysqldump 到 deploy/ecs/backups，保留 7 天
# 用法：bash deploy/ecs/backup-db.sh    （由 cron 每日调用）
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKUP_DIR="$ROOT_DIR/deploy/ecs/backups"
COMPOSE_FILE="$ROOT_DIR/deploy/ecs/docker-compose.ecs.yml"
KEEP_DAYS=7

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/studyflow-$STAMP.sql.gz"

# 口令从 .env 读取，不在命令行暴露（避免 ps 泄露）
set -a
# shellcheck disable=SC1090
. "$ROOT_DIR/.env"
set +a

docker compose --env-file "$ROOT_DIR/.env" -f "$COMPOSE_FILE" exec -T db \
  mysqldump -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" \
  --single-transaction --quick --routines --events --no-tablespaces \
  --default-character-set=utf8mb4 "$MYSQL_DATABASE" \
  | gzip -9 > "$OUT"

# 校验非空，避免把失败结果当备份
if [ ! -s "$OUT" ]; then
  echo "[fail] 备份为空：$OUT" >&2
  exit 1
fi

find "$BACKUP_DIR" -name 'studyflow-*.sql.gz' -type f -mtime +"$KEEP_DAYS" -delete
echo "[ok] $(basename "$OUT") $(du -h "$OUT" | cut -f1)"
