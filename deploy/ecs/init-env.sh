#!/usr/bin/env bash
# 首次生成 Beta 部署用的 .env：所有密钥/口令在本机生成，不写入仓库、不回显
# 用法：在仓库根执行 bash deploy/ecs/init-env.sh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"

if [ -f "$ENV_FILE" ]; then
  echo "[skip] $ENV_FILE 已存在，未覆盖。如需重建请先手动移走。"
  exit 0
fi

need() { command -v "$1" >/dev/null 2>&1 || { echo "缺少命令：$1"; exit 1; }; }
need openssl

rand() { openssl rand -hex "$1"; }

DB_PASS="$(rand 24)"
ROOT_PASS="$(rand 24)"
SECRET="$(rand 32)"   # 64 个十六进制字符 = 32 字节

umask 077
cat > "$ENV_FILE" <<EOF
# 由 deploy/ecs/init-env.sh 自动生成；含密钥，已由 .gitignore 忽略，禁止提交
MYSQL_ROOT_PASSWORD=$ROOT_PASS
MYSQL_DATABASE=studyflow
MYSQL_USER=studyflow
MYSQL_PASSWORD=$DB_PASS

DATABASE_URL=mysql+pymysql://studyflow:$DB_PASS@db:3306/studyflow?charset=utf8mb4

CORS_ORIGINS=http://47.83.154.10
STUDYFLOW_SECRET=$SECRET
PORT=8000
EOF
umask 022

chmod 600 "$ENV_FILE"
echo "[ok] 已生成 $ENV_FILE（权限 600）。内容不回显，如需查看请自行 cat。"

mkdir -p "$ROOT_DIR/deploy/ecs/nginx/certbot/www" \
         "$ROOT_DIR/deploy/ecs/nginx/certbot/conf" \
         "$ROOT_DIR/deploy/ecs/nginx/certbot/log" \
         "$ROOT_DIR/deploy/ecs/backups"
echo "[ok] 已创建 certbot 与备份目录。"
