#!/usr/bin/env bash
# 在 ECS 上安装 Docker Engine + Compose v2，并把当前用户加入 docker 组
# 用法：sudo bash deploy/ecs/install-docker.sh
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "请用 sudo 运行：sudo bash deploy/ecs/install-docker.sh" >&2
  exit 1
fi

TARGET_USER="${SUDO_USER:-studyflow}"

echo "[1/4] 安装基础依赖"
apt-get update
apt-get install -y ca-certificates curl gnupg

echo "[2/4] 添加 Docker 官方仓库"
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /tmp/docker.gpg
gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg /tmp/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get update

echo "[3/4] 安装 Docker Engine 与 Compose 插件"
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

echo "[4/4] 授权用户 $TARGET_USER 使用 docker（重新登录后生效）"
usermod -aG docker "$TARGET_USER"

systemctl enable --now docker
docker --version
docker compose version
echo "[ok] 安装完成。请退出 SSH 重新登录，使 docker 组权限生效。"
