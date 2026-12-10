#!/usr/bin/env bash
# 备份恢复演练：把最新备份导入临时库 studyflow_restore_test，核对行数后删除临时库
# 用法：在仓库根执行 bash deploy/ecs/restore-drill.sh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"
COMPOSE=(docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml)

set -a; . ./.env; set +a

LATEST="$(ls -1t deploy/ecs/backups/studyflow-*.sql.gz | head -1)"
[ -n "$LATEST" ] || { echo "[fail] 没有可用备份"; exit 1; }
echo "[1/5] 使用备份：$(basename "$LATEST")"

TEST_DB="studyflow_restore_test"
echo "[2/5] 重建临时库 $TEST_DB"
"${COMPOSE[@]}" exec -T db mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e \
  "DROP DATABASE IF EXISTS $TEST_DB; CREATE DATABASE $TEST_DB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>/dev/null

echo "[3/5] 导入"
gunzip -c "$LATEST" | "${COMPOSE[@]}" exec -T db mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$TEST_DB" 2>/dev/null

echo "[4/5] 核对行数（源库 vs 恢复库）"
for t in users sessions tasks alembic_version; do
  src="$("${COMPOSE[@]}" exec -T db mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B -e "SELECT COUNT(*) FROM $MYSQL_DATABASE.$t;" 2>/dev/null | tr -d '\r')"
  dst="$("${COMPOSE[@]}" exec -T db mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N -B -e "SELECT COUNT(*) FROM $TEST_DB.$t;" 2>/dev/null | tr -d '\r')"
  if [ "$src" = "$dst" ]; then echo "  PASS  $t: $src"; else echo "  FAIL  $t: 源=$src 恢复=$dst"; fi
done

echo "[5/5] 清理临时库"
"${COMPOSE[@]}" exec -T db mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -e "DROP DATABASE $TEST_DB;" 2>/dev/null
echo "[ok] 恢复演练结束，源库未改动。"
