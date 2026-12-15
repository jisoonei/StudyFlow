#!/usr/bin/env bash
# Run from the deployed repository root. No sudo, sourcing .env, migrations or writes.
set -euo pipefail
export LC_ALL=C
backend_id() { docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml ps -q backend 2>/dev/null; }
fail() { printf '%s\n' "incomplete=$1" >&2; exit 1; }

shopt -s nullglob
last=''
for file in deploy/ecs/backups/studyflow-????????-??????.sql.gz; do last=$file; done
if [[ -z "$last" ]]; then
  echo 'latest_gzip=unavailable'
elif [[ -f "$last" && ! -L "$last" && -s "$last" ]] && gzip -t -- "$last" 2>/dev/null; then
  printf 'latest_gzip_mtime_utc=%s\n' "$(date -u -r "$last" +%FT%TZ)"
else
  echo 'latest_gzip=invalid'
fi
echo 'restore_test=not_performed'

cid=$(backend_id) || fail compose
[[ $cid =~ ^[a-f0-9]{12,64}$ ]] || fail single_backend
image=$(docker inspect --format '{{.Image}}' "$cid" 2>/dev/null) || fail image
[[ $image =~ ^sha256:[a-f0-9]{64}$ ]] || fail image
printf 'image_id=%s\n' "$image"

# Pin the container and inspect only code plus database metadata.
docker exec -i -w /app "$cid" python -IB - 2>/dev/null <<'PY' || fail metadata
import hashlib
import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

paths = ["requirements.txt", "alembic.ini"]
for folder in ("app", "alembic"):
    paths.extend(str(p) for p in Path(folder).rglob("*.py"))
h = hashlib.sha256()
for path in sorted(paths):
    h.update(path.encode() + b"\0" + hashlib.sha256(Path(path).read_bytes()).digest())
known = {
    "2c79028590353238a61c17536a6df40908a26c2333a5ef3e66cea35263b3d5f6": "863a7df",
    "a3b33c0454e4e7b40f36b48c85ff53b199cfae2351bcf83d6fc9d6b2ab54ff97": "18d0485",
}
print("source_match=" + known.get(h.hexdigest(), "unknown"), flush=True)
url = make_url(os.environ["DATABASE_URL"])
if url.drivername != "mysql+pymysql":
    raise SystemExit(1)
with create_engine(url, connect_args={"connect_timeout": 5, "read_timeout": 5}).connect() as db:
    db.exec_driver_sql("START TRANSACTION READ ONLY")
    heads = db.exec_driver_sql("SELECT version_num FROM alembic_version").scalars().all()
    allowed = {"c3d6e9f12a45", "d4b8f1c7a2e9", "b6a000000001", "f1a05b300001"}
    print("revision=" + (heads[0] if len(heads)==1 and heads[0] in allowed else "unknown_or_multiple"))
    names = set(db.exec_driver_sql(
        "SELECT table_name FROM information_schema.tables WHERE table_schema=DATABASE() "
        "AND table_name IN ('user_identities','task_create_receipts')"
    ).scalars())
    for table in ("user_identities", "task_create_receipts"):
        print(table + "=" + ("visible" if table in names else "not_visible"))
    db.rollback()
PY
[[ $(backend_id) == "$cid" ]] || fail container_changed
echo 'release_decision=manual_review'
