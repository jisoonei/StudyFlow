#!/usr/bin/env bash
# Run after both loopback builds. Never point at an existing service.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${WEB_DIST:?Set WEB_DIST to the isolated main build directory}"
test -f "$WEB_DIST/index.html"
test -f dist-h5/index.html
tmp=$(mktemp -d)
export DATABASE_URL="sqlite:///$tmp/data.db" STUDYFLOW_SECRET="$(openssl rand -hex 32)"
export WECHAT_CONTAINER_TRUSTED=false
unset WECHAT_APPID WECHAT_SECRET
pids=()
cleanup() {
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  wait || true
  rm -rf -- "$tmp"
}
trap cleanup EXIT
(cd ../backend && python -m alembic upgrade head)
(cd ../backend && exec python -m uvicorn app.main:app --host 127.0.0.1 --port 18772) >"$tmp/api" 2>&1 &
pids+=("$!")
python -m http.server 18773 --bind 127.0.0.1 -d dist-h5 >"$tmp/h5" 2>&1 &
pids+=("$!")
python -m http.server 18774 --bind 127.0.0.1 -d "$WEB_DIST" >"$tmp/web" 2>&1 &
pids+=("$!")
sleep 2
for pid in "${pids[@]}"; do kill -0 "$pid"; done
export STUDYFLOW_ISOLATED_TEST=1
for width in "${@:-320}"; do
  if [[ "${STUDYFLOW_TEST_COACH:-0}" == 1 ]]; then
    python -u tests/coach.py "$width"
  else
    python -u tests/joint.py "$width"
  fi
done
