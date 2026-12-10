#!/usr/bin/env bash
# ECS 安全加固：SSH 仅密钥登录、防火墙、自动安全更新
# 用法：sudo bash deploy/ecs/harden.sh [你的固定公网IP/32]
# 警告：启用后只能用密钥登录；执行前确认私钥可登录，且保留一个已登录会话以便回滚。
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "请用 sudo 运行：sudo bash deploy/ecs/harden.sh" >&2
  exit 1
fi

ADMIN_CIDR="${1:-}"

echo "[1/5] 关闭 SSH 密码登录（仅保留密钥）"
install -d -m 755 /etc/ssh/sshd_config.d
cat > /etc/ssh/sshd_config.d/99-studyflow-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
ChallengeResponseAuthentication no
PermitRootLogin no
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
EOF
sshd -t
echo "  [ok] 配置语法正确"

echo "[2/5] 防火墙：仅放行 22/80/443"
ufw --force reset >/dev/null
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
if [ -n "$ADMIN_CIDR" ]; then
  ufw allow from "$ADMIN_CIDR" to any port 22 proto tcp >/dev/null
  echo "  [ok] 22 仅允许 $ADMIN_CIDR"
else
  ufw allow 22/tcp >/dev/null
  echo "  [warn] 22 对所有来源放行（未提供管理 IP）"
fi
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null
ufw status verbose

echo "[3/5] 重启 SSH 服务应用配置"
systemctl reload ssh || systemctl restart ssh
echo "  [ok] 已重载（当前会话不会断开）"

echo "[4/5] 自动安全更新"
export DEBIAN_FRONTEND=noninteractive
apt-get install -y unattended-upgrades >/dev/null
dpkg-reconfigure -f noninteractive unattended-upgrades >/dev/null 2>&1 || true
systemctl enable --now unattended-upgrades >/dev/null
echo "  [ok] unattended-upgrades 已启用"

echo "[5/5] 内核/系统例行更新"
apt-get update -qq
apt-get -y upgrade

echo "[ok] 加固完成。请新开一个终端验证密钥登录：ssh -i <私钥> studyflow@<IP>"
