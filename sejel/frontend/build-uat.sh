#!/usr/bin/env bash
set -euo pipefail

# UAT-only build and deploy. NEVER writes to ../staticfiles/vue (production
# nginx :8004 root) or to the Frappe app's shared public/assets directory.
# Output root is owned by UAT alone and is referenced by nginx :8007.
UAT_ROOT="/var/www/sejel-uat"

cd "$(dirname "$0")"
mkdir -p "$UAT_ROOT"
npm run build -- --outDir "$UAT_ROOT" --emptyOutDir

echo "✓ UAT SPA built and deployed to $UAT_ROOT"
echo "  nginx :8007 serves this directory (sites-enabled/sejel-test)"
