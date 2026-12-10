#!/usr/bin/env bash
# Let's Encrypt 自动续期：到期前 30 天内才会实际续签，随后重载 Nginx
# 用法：cron 每日调用 bash deploy/ecs/certbot-renew.sh
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"
COMPOSE=(docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml)

"${COMPOSE[@]}" --profile certbot run --rm certbot renew --quiet
RENEW_RC=$?

if [ "$RENEW_RC" -ne 0 ]; then
  echo "[fail] certbot renew 返回 $RENEW_RC"
  exit "$RENEW_RC"
fi

"${COMPOSE[@]}" exec -T nginx nginx -s reload >/dev/null 2>&1 || echo "[warn] nginx 重载失败，请手动检查"
echo "[ok] $(date '+%F %T') 续期检查完成"
