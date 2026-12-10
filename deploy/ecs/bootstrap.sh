#!/usr/bin/env bash
# Beta 首次部署：拉代码 → 生成 .env → 构建启动 → 健康检查
# 用法（在仓库根，sudo 权限可选）：bash deploy/ecs/bootstrap.sh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"
COMPOSE_FILE="deploy/ecs/docker-compose.ecs.yml"

echo "[1/5] 生成环境变量"
bash deploy/ecs/init-env.sh

echo "[2/5] 构建镜像"
docker compose -f "$COMPOSE_FILE" build

echo "[3/5] 启动服务（迁移随 backend 容器启动自动执行）"
docker compose -f "$COMPOSE_FILE" up -d

echo "[4/5] 等待健康检查"
for i in $(seq 1 60); do
  if curl -fsS -m 3 http://127.0.0.1/api/v1/health | grep -q '"ok"'; then
    echo "[ok] /api/v1/health 正常"
    break
  fi
  [ "$i" -eq 60 ] && { echo "[fail] 健康检查超时"; docker compose -f "$COMPOSE_FILE" logs --tail=80; exit 1; }
  sleep 5
done

echo "[5/5] 当前状态"
docker compose -f "$COMPOSE_FILE" ps
