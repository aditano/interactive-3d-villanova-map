#!/usr/bin/env bash
# Build Blood WASM and stage the GitHub Pages site under docs/
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="${HOME}/.blood/bin:${PATH}"
cd "$ROOT"

echo "Building Blood wasm (0.0.26)…"
blood build villanova_map --target wasm32-unknown-unknown --emit cdylib -o /tmp/villanova_map.wasm --release

mkdir -p docs/data docs/tex
cp /tmp/villanova_map.wasm docs/villanova_map.wasm
cp web/index.html web/style.css web/main.js web/glue.js web/gl.js docs/
cp data/campus.min.json docs/data/campus.min.json
cp data/trees.min.json docs/data/trees.min.json
cp data/ATTRIBUTION.md docs/data/ATTRIBUTION.md
cp web/tex/*.jpg docs/tex/
# GitHub Pages: skip Jekyll processing
touch docs/.nojekyll

# Ensure relative asset paths (no absolute URLs)
grep -q 'villanova_map.wasm' docs/main.js
grep -q './style.css' docs/index.html

echo "Staged docs/ for GitHub Pages (base: /interactive-3d-villanova-map/)"
ls -lh docs docs/data
