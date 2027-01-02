#!/usr/bin/env bash
# Builds site/: the game and nothing else. The slides stay in the repo; `pnpm dev` shows them.
set -euo pipefail
rm -rf site
mkdir -p site
cp game/index.html site/
touch site/.nojekyll
