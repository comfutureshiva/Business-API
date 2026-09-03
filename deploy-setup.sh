#!/usr/bin/env bash
# BusinessOS — one-step local git setup for deployment.
# Safe to run more than once. It prepares the repo; it does NOT push anywhere
# (pushing needs your GitHub login). Run it, then follow the printed steps.

set -e
cd "$(dirname "$0")"

echo "→ Setting up git for BusinessOS…"

# 1. git installed?
if ! command -v git >/dev/null 2>&1; then
  echo "✗ git is not installed. Install it with:  xcode-select --install"
  exit 1
fi

# 2. Make sure secrets & junk never get committed.
cat > .gitignore <<'EOF'
node_modules/
dist/
.env
*.log
coverage/
.DS_Store
dk/
dk2/
v2/
v3/
EOF

# 3. Init repo if needed, then commit everything.
if [ ! -d .git ]; then
  git init -b main
fi
git add -A
if git diff --cached --quiet; then
  echo "→ Nothing new to commit."
else
  git commit -m "BusinessOS: deploy-ready build"
  echo "✓ Committed."
fi

cat <<'STEPS'

────────────────────────────────────────────────────────
✓ Local repo is ready. Now do these 3 things:

1. Create an EMPTY repo on github.com (no README), e.g. "businessos-api".

2. Connect and push (replace YOUR-USERNAME):
     git remote add origin https://github.com/YOUR-USERNAME/businessos-api.git
     git push -u origin main

3. Go to railway.app → New Project → Deploy from GitHub repo → pick it.
   Then add a PostgreSQL and a Redis (one click each), set JWT_SECRET in
   Variables, and Generate a Domain.

Full walk-through is in DEPLOY.md.
────────────────────────────────────────────────────────
STEPS
