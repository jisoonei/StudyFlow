#!/usr/bin/env bash
# Run from a trusted checkout with a trusted, single-schema logical dump.
set -euo pipefail
umask 077
[[ $# == 2 && $2 =~ ^[0-9a-f]{64}$ ]] || { echo 'Usage: bash deploy/ecs/candidate.sh backup.sql.gz sha256' >&2; exit 2; }
dump=$(realpath -- "$1")
[[ -f $dump && $(sha256sum <"$dump" | cut -d' ' -f1) == "$2" ]]
gzip -t -- "$dump"
cd "$(dirname "$0")/../.."
test -f .env
unset COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_PROFILES
project=sftrial$(openssl rand -hex 8)
dc() { docker compose --env-file .env -p "$project" -f deploy/ecs/docker-compose.ecs.yml -f deploy/ecs/candidate.yml "$@"; }
echo "Candidate: $project"
dc config -q
dc build backend
dc up -d --wait --wait-timeout 180 db
db=$(dc ps -q db)
[[ -n $db && $(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$db") == "$project" ]]
[[ $(docker network inspect -f '{{.Internal}}' "${project}_default") == true ]]
# Wait for TCP, not the MySQL entrypoint's transient socket-only server.
admin() { docker exec -i "$db" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --host=127.0.0.1 --user=root --batch -N --binary-mode studyflow'; }
for i in {1..90}; do
  if echo 'SELECT 1' | admin >/dev/null 2>&1; then break; fi
  sleep 1
done
[[ $(echo 'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()' | admin) == 0 ]]
gzip -dc -- "$dump" | admin >/dev/null
image=$(docker image inspect -f "{{.Id}}" "${project}-backend")
# The generated administrator secret goes only to a short-lived local job via stdin.
docker exec "$db" printenv MYSQL_ROOT_PASSWORD |
  docker run --rm -i --network "container:$db" "$image" python -m app.release_db migrate
admin <<'SQL'
REVOKE ALL PRIVILEGES ON studyflow.* FROM 'studyflow'@'%';
GRANT SELECT,INSERT,UPDATE,DELETE ON studyflow.* TO 'studyflow'@'%';
SQL
dc run --no-deps --rm -T backend python -m app.release_db probe
dc up -d --no-deps --no-build --wait --wait-timeout 90 backend
dc exec -T backend python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=5).read()"
echo "PASS $project internal backend only. No traffic switched."
