#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

started=$(date +%s)
old_head=$(git rev-parse HEAD)
if [ -n "${DEPLOY_REF:-}" ]; then git reset --hard -q "$DEPLOY_REF"; else git pull --ff-only -q; fi
new_head=$(git rev-parse HEAD)
echo "Commit: $(git log --oneline -1)"

if [ "$old_head" = "$new_head" ] && [ "${1:-}" != "--force" ]; then
  echo "No new commits. Use --force to rebuild anyway."
  exit 0
fi

if [ ! -d node_modules ] || ! git diff --quiet "$old_head" "$new_head" -- package-lock.json; then
  echo "package-lock.json changed, running npm ci..."
  npm ci --no-audit --no-fund
else
  echo "Dependencies unchanged, skipping npm ci."
fi

if ! git diff --quiet "$old_head" "$new_head" -- drizzle; then
  echo "NOTE: new database migration. Run: npm run db:migrate"
fi

echo "Building..."
rm -rf .next-build .next-old .next/types .next/dev
NEXT_DIST_DIR=.next-build npm run build > /tmp/klip-klop-build.log 2>&1 || { tail -30 /tmp/klip-klop-build.log; exit 1; }
if [ -d .next-build ]; then
  if [ -d .next ]; then mv .next .next-old; fi
  mv .next-build .next
fi
sudo systemctl restart klip-klop
rm -rf .next-old
echo "Deployed in $(( $(date +%s) - started ))s."
