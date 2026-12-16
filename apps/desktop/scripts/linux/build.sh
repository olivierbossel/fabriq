#!/usr/bin/env bash
# Builds the Linux release of the desktop app (.deb, .rpm, .AppImage) in a container, from the committed HEAD.
# Usage: apps/desktop/scripts/linux/build.sh [amd64|arm64]   (default amd64)
# Output: dist-linux/<arch>/ at the repository root. Needs Docker (OrbStack or Docker Desktop).
set -euo pipefail
arch="${1:-amd64}"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(git -C "$here" rev-parse --show-toplevel)"
image="timbr-linux-build:$arch"
out="$root/dist-linux/$arch"

docker build --platform "linux/$arch" -t "$image" "$here"

src="$(mktemp -d)"
trap 'rm -rf "$src"' EXIT
git -C "$root" archive HEAD | tar -x -C "$src"
mkdir -p "$out"

docker run --rm --platform "linux/$arch" \
  -v "$src:/src" -v "$out:/out" \
  -v "timbr-linux-cargo-$arch:/usr/local/cargo/registry" \
  -v "timbr-linux-target-$arch:/target" \
  -v "timbr-linux-pnpm-$arch:/pnpm-store" \
  -e CARGO_TARGET_DIR=/target \
  "$image" bash -euo pipefail -c '
    pnpm config set store-dir /pnpm-store
    pnpm install --frozen-lockfile
    cd apps/desktop
    pnpm tauri build
    rm -rf /out/*
    find /target/release/bundle -iname "fabriq*" \( -name "*.deb" -o -name "*.rpm" -o -name "*.AppImage" \) -exec cp {} /out/ \;
    ls -lh /out
  '
echo "Linux build → $out"
