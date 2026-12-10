#!/usr/bin/env bash
# 按“精确用户名”清理测试账号，禁止前缀/模糊匹配
# 用法：在仓库根执行 bash deploy/ecs/cleanup-test-accounts.sh
# 前置：脚本会先自动备份数据库；执行后打印清理前后计数
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"
COMPOSE=(docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml)

# ==== 唯一允许删除的账号名单（逐条精确匹配；新增必须人工确认后写入） ====
TEST_ACCOUNTS=(
  "beta_a_a06aa3"
  "beta_b_a06aa3"
  "xxxxxxxxxxx"
  "beta_weak_a06aa3"
  "beta_a_6eef17"
  "beta_b_6eef17"
  "a9b788d"
  "b9b788d"
  "v7m2q"
  "v7m2q2"
  "a4b3e1d"
  "b4b3e1d"
  "h1k9z"
  "prodA9"
  "prodB9"
)

[ "${#TEST_ACCOUNTS[@]}" -gt 0 ] || { echo "[fail] 名单为空，拒绝执行"; exit 1; }

set -a; . ./.env; set +a

# 生成 SQL：IN 列表用引号包裹的精确字符串
NAMES_SQL=""
for name in "${TEST_ACCOUNTS[@]}"; do
  NAMES_SQL+="${NAMES_SQL:+,}'$name'"
done

echo "[1/4] 先备份"
bash deploy/ecs/backup-db.sh | tail -1

echo "[2/4] 清理前计数"
"${COMPOSE[@]}" exec -T db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -t -e "
SELECT (SELECT COUNT(*) FROM $MYSQL_DATABASE.users) AS users,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.sessions) AS sessions,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.tasks) AS tasks,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.subjects) AS subjects;
" 2>/dev/null

echo "[3/4] 按精确名单删除（子表按 user_id，users 按 username）"
# 所有带 user_id 的表先删；顺序无关，均为同一 user_id 集合
for table in sessions tasks collections subjects goal profile reminders exam_countdowns summary_preferences user_identities; do
  has_col="$("${COMPOSE[@]}" exec -T db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -N -B -e \
    "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema='$MYSQL_DATABASE' AND table_name='$table' AND column_name='user_id';" 2>/dev/null | tr -d '\r')"
  if [ "$has_col" = "1" ]; then
    "${COMPOSE[@]}" exec -T db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -e \
      "DELETE FROM $MYSQL_DATABASE.$table WHERE user_id IN (SELECT id FROM $MYSQL_DATABASE.users WHERE username IN ($NAMES_SQL));" 2>/dev/null
    echo "  deleted from $table"
  fi
done

"${COMPOSE[@]}" exec -T db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -e \
  "DELETE FROM $MYSQL_DATABASE.users WHERE username IN ($NAMES_SQL);" 2>/dev/null

echo "[4/4] 清理后计数"
"${COMPOSE[@]}" exec -T db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -t -e "
SELECT (SELECT COUNT(*) FROM $MYSQL_DATABASE.users) AS users,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.sessions) AS sessions,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.tasks) AS tasks,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.subjects) AS subjects;
SELECT id, username FROM $MYSQL_DATABASE.users ORDER BY id;
" 2>/dev/null
