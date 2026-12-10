#!/usr/bin/env bash
# Beta 部署自检：迁移版本、表结构、本机与公网健康检查、端口暴露
# 用法：在仓库根执行 bash deploy/ecs/verify.sh [公网IP]
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"
PUBLIC_IP="${1:-47.83.154.10}"
COMPOSE=(docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml)

echo "== 1. Alembic 当前版本 =="
"${COMPOSE[@]}" exec -T backend python -m alembic current 2>&1 | tail -3

echo "== 2. 表结构 =="
set -a; . ./.env; set +a
"${COMPOSE[@]}" exec -T db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" \
  -N -B -e "SELECT table_name FROM information_schema.tables WHERE table_schema='$MYSQL_DATABASE' ORDER BY table_name;" 2>/dev/null

echo "== 3. 本机健康检查 =="
curl -s -m 5 http://127.0.0.1/api/v1/health; echo

echo "== 4. 公网健康检查 =="
curl -s -m 8 "http://$PUBLIC_IP/api/v1/health"; echo

echo "== 5. 宿主机监听端口（应只有 22/80/443） =="
ss -lnt | awk 'NR>1 {print $4}' | grep -v '^127.0.0.53' | sort -u

echo "== 6. 容器状态 =="
"${COMPOSE[@]}" ps
