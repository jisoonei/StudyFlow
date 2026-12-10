#!/usr/bin/env bash
# 签发 Let's Encrypt 证书并启用 HTTPS 配置
# 前置：DNS 已把 api.<域名> 指向本机公网 IP；安全组已放行 80/443
# 用法：bash deploy/ecs/certbot-init.sh api.example.com you@example.com
set -euo pipefail

DOMAIN="${1:?用法: certbot-init.sh <域名> <邮箱>}"
EMAIL="${2:?用法: certbot-init.sh <域名> <邮箱>}"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/deploy/ecs/docker-compose.ecs.yml"
NGINX_DIR="$ROOT_DIR/deploy/ecs/nginx"

echo "[1/4] 申请证书：$DOMAIN"
docker compose --env-file "$ROOT_DIR/.env" -f "$COMPOSE_FILE" --profile certbot run --rm certbot \
  certonly --webroot -w /var/www/certbot \
  --email "$EMAIL" --agree-tos --no-eff-email \
  -d "$DOMAIN"

echo "[2/4] 生成 HTTPS 配置"
sed "s/__DOMAIN__/$DOMAIN/g" "$NGINX_DIR/ssl.conf.template" > "$NGINX_DIR/conf.d/ssl.conf"
rm -f "$NGINX_DIR/conf.d/default.conf"

echo "[3/4] 校验并重载 Nginx"
docker compose --env-file "$ROOT_DIR/.env" -f "$COMPOSE_FILE" exec nginx nginx -t
docker compose --env-file "$ROOT_DIR/.env" -f "$COMPOSE_FILE" exec nginx nginx -s reload

echo "[4/4] 完成。验证：curl -I https://$DOMAIN/api/v1/health"
echo "续期：docker compose -f deploy/ecs/docker-compose.ecs.yml --profile certbot run --rm certbot renew && docker compose -f deploy/ecs/docker-compose.ecs.yml exec nginx nginx -s reload"
