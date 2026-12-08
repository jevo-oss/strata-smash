#!/bin/bash
# Stamps a build id into index.html (cache-busting ?v=) and version.json into ./site
set -e
cd "$(dirname "$0")/.."
B=${1:-$(date +%Y%m%d%H%M%S)}
rm -rf site && mkdir -p site/icons
cp core.js ui.js style.css manifest.webmanifest site/ && cp icons/*.png site/icons/
sed "s/__BUILD__/$B/g" index.html > site/index.html
echo "{\"build\":\"$B\"}" > site/version.json
touch site/.nojekyll
echo "built $B"
