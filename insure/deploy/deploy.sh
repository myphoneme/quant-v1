#!/usr/bin/env bash
# Usage: deploy.sh <sha>   Runs on host1 as user "deploy". Rolls back on failed health check.
set -euo pipefail

SHA="${1:?usage: deploy.sh <sha>}"
REPO=/home/workspace/phonemequant/quant-v1
APP="$REPO/insure"
STATE="$REPO/.deployed_sha"
PREV="$(cat "$STATE" 2>/dev/null || true)"

git -C "$REPO" fetch --quiet origin
git -C "$REPO" merge-base --is-ancestor "$SHA" origin/main

rollback() {
  echo "health check failed; rolling back to ${PREV:-none}" >&2
  [ -n "$PREV" ] && { git -C "$REPO" checkout --quiet "$PREV"; sudo systemctl restart insure; }
  exit 1
}

git -C "$REPO" checkout --quiet "$SHA"
cd "$APP"
./.venv/bin/pip install --quiet -r requirements.txt
./.venv/bin/python -m pytest -q || rollback
sudo systemctl restart insure
sleep 2
for p in / /regulations /line/term; do
  code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:5057$p")
  [ "$code" = "200" ] || { echo "$p -> $code"; rollback; }
done
echo "$SHA" > "$STATE"
echo "deployed $SHA"
