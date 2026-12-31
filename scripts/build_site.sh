#!/usr/bin/env bash
# Build Blood WASM and stage the GitHub Pages site under docs/
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="${HOME}/.blood/bin:${PATH}"
cd "$ROOT"

# A syntax error in any module stops the map from loading.
for f in web/*.js; do
  node --input-type=module --check < "$f" || { echo "Syntax error in $f" >&2; exit 1; }
done

echo "Building Blood wasm (0.0.26)…"
blood build villanova_map --target wasm32-unknown-unknown --emit cdylib -o /tmp/villanova_map.wasm --release

mkdir -p docs/data docs/tex
cp /tmp/villanova_map.wasm docs/villanova_map.wasm
cp web/index.html web/style.css web/main.js web/glue.js web/gl.js web/sim.js web/cinematic.js web/terrain.js web/nav.js web/site.js web/weather.js web/crossings.js web/render_scale.js web/manifest.webmanifest docs/
for f in areas station_site ithan_bridge keystone_underpass; do if [ -f "web/$f.js" ]; then cp "web/$f.js" docs/; fi; done
# Link-preview / icon assets (absolute og:image URLs in index.html; icons are relative).
cp web/og-image.jpg web/apple-touch-icon.png web/favicon.svg web/favicon-32x32.png web/favicon-16x16.png docs/
if [ -f data/areas.json ]; then cp data/areas.json docs/data/areas.json; fi
mkdir -p docs/hdri
cp web/hdri/*.hdr docs/hdri/
cp data/campus.min.json docs/data/campus.min.json
cp data/props.json docs/data/props.json
cp data/sites.json docs/data/sites.json
if [ -f data/crossings.json ]; then cp data/crossings.json docs/data/crossings.json; fi
cp data/building_info.json docs/data/building_info.json
cp data/terrain.json docs/data/terrain.json
cp data/trees.min.json docs/data/trees.min.json
cp data/ATTRIBUTION.md docs/data/ATTRIBUTION.md
cp web/tex/*.jpg docs/tex/
# GitHub Pages: skip Jekyll processing
touch docs/.nojekyll

# Cache busting: docs/version.json plus ?v=<version> on every local asset URL.
# Absolute https:// og:/twitter: image URLs are left alone (stamp_version skips schemes).
node scripts/stamp_version.mjs docs

# Ensure relative asset paths for app assets; preview image stays absolute https.
grep -q 'villanova_map.wasm' docs/main.js
grep -q './style.css' docs/index.html
grep -q 'property="og:image" content="https://aditano.github.io/interactive-3d-villanova-map/og-image.jpg"' docs/index.html
test -f docs/og-image.jpg

echo "Staged docs/ for GitHub Pages (base: /interactive-3d-villanova-map/)"
ls -lh docs docs/data
