#!/bin/bash
# Build and publish ./site to the gh-pages branch of jevo-oss/strata-smash (GitHub Pages)
set -e
cd "$(dirname "$0")/.."
B=$(date +%Y%m%d%H%M%S)
./tools/build.sh "$B"
cd site
rm -rf .git && git init -q && git checkout -q -b gh-pages
git add -A && git -c user.name=jevo-oss -c user.email=jevo-oss@users.noreply.github.com commit -qm "deploy $B"
git push -q -f https://github.com/jevo-oss/strata-smash.git gh-pages
rm -rf .git
echo "deployed $B"
