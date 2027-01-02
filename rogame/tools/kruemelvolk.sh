#!/usr/bin/env bash
# Übernimmt eine gebaute Krümelvolk-Version: tools/kruemelvolk.sh /pfad/zu/kruemelvolk/dist
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f "$1/index.html" ] || { echo "Dort liegt keine gebaute Version: $1"; exit 1; }
rm -rf public/kruemelvolk && mkdir -p public/kruemelvolk
# Offline-Cache und Installation übernimmt Rogame
cp -r "$1/." public/kruemelvolk/ && rm -f public/kruemelvolk/{sw.js,manifest.webmanifest,icon-512.png,icon-maskable-512.png,apple-touch-icon.png}
find public/kruemelvolk -name '*.woff' -delete
