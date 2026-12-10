#!/usr/bin/env bash
# 只读：列出全部账号与每账号数据量，供人工确认测试账号名单
# 用法：在仓库根执行 bash deploy/ecs/list-accounts.sh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"
COMPOSE=(docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml)

set -a; . ./.env; set +a

"${COMPOSE[@]}" exec -T db mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -t -e "
SELECT u.id, u.username, u.created_at,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.sessions s WHERE s.user_id = u.id)  AS sessions,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.tasks t WHERE t.user_id = u.id)     AS tasks,
       (SELECT COUNT(*) FROM $MYSQL_DATABASE.subjects j WHERE j.user_id = u.id)  AS subjects
FROM $MYSQL_DATABASE.users u
ORDER BY u.id;
" 2>/dev/null
