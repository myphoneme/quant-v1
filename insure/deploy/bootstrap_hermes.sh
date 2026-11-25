#!/usr/bin/env bash
# One-time setup on Hermes / host1. Run as user "deploy".
# Usage: bash bootstrap_hermes.sh <git-ssh-url>
#   e.g. bash bootstrap_hermes.sh git@github-quant-v1:myphoneme/quant-v1.git
set -euo pipefail

REPO_URL="${1:?usage: bootstrap_hermes.sh <git-ssh-url>}"
REPO=/home/workspace/phonemequant/quant-v1
APP="$REPO/insure"

mkdir -p /home/workspace/phonemequant
[ -d "$REPO/.git" ] || git clone "$REPO_URL" "$REPO"
cd "$APP"
python3 -m venv .venv
./.venv/bin/pip install -r requirements.txt
mkdir -p data/backups

if [ ! -f .env ]; then
  TOKEN="$(python3 -c 'import secrets;print(secrets.token_urlsafe(32))')"
  printf 'INSURE_DB=%s/data/insure.db\nADMIN_TOKEN=%s\n' "$APP" "$TOKEN" > .env
  chmod 600 .env
  echo "Created .env with a new ADMIN_TOKEN (stored only on this host)."
fi

echo "Next: sudo cp deploy/insure.service /etc/systemd/system/ && sudo systemctl enable --now insure"
echo "Next: sudo cp deploy/nginx-insure.conf /etc/nginx/sites-available/insure && sudo ln -s /etc/nginx/sites-available/insure /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx"
echo "Next (owner, by hand): point DNS insure.phonemequant.com to host1 IP."
