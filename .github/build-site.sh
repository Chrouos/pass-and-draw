#!/usr/bin/env bash
# Builds site/: the game at the root, the slides under deck/. Run it in a clean checkout (CI does);
# it swaps in the Pages base path and puts the config back afterwards.
set -euo pipefail
cp open-slide.config.ts /tmp/open-slide.config.bak
trap 'cp /tmp/open-slide.config.bak open-slide.config.ts' EXIT
echo "export default { base: '/pass-and-draw/deck/' };" > open-slide.config.ts
pnpm exec open-slide build
rm -rf site
mkdir -p site
cp game/index.html site/
cp -R dist site/deck
touch site/.nojekyll
# Pages has no rewrites: give each deck its own copy of the app shell so its link opens directly
for d in slides/*/; do
  id=$(basename "$d")
  mkdir -p "site/deck/s/$id"
  cp dist/index.html "site/deck/s/$id/"
done
