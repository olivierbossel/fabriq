#!/bin/sh
# Builds Fabriq for macOS signed with the Developer ID and notarized by Apple, as the macOS workflow does:
#   pnpm build:mac            (more options for `tauri build` can follow)
#
# It needs, on this Mac (docs/RELEASING.md):
# - the "Developer ID Application" certificate with its private key, in the keychain;
# - the App Store Connect API key for notarization: AuthKey_<key id>.p8 and the file "issuer", in ~/.tauri/apple
#   (or in the folder FABRIQ_APPLE_DIR).
set -eu
cd "$(dirname "$0")/.."
fail() { echo "[sign] $1 (docs/RELEASING.md)" >&2; exit 1; }

[ "$(uname)" = Darwin ] || fail "a macOS build can only be signed on a Mac"

dir=${FABRIQ_APPLE_DIR:-$HOME/.tauri/apple}
APPLE_SIGNING_IDENTITY=${APPLE_SIGNING_IDENTITY:-$(security find-identity -v -p codesigning | sed -n 's/.*) \([0-9A-F]\{40\}\) "Developer ID Application.*/\1/p' | head -n 1)}
[ -n "$APPLE_SIGNING_IDENTITY" ] || fail "no Developer ID Application certificate in the keychain"

key=$(find "$dir" -maxdepth 1 -name 'AuthKey_*.p8' 2>/dev/null | head -n 1)
[ -n "$key" ] && [ -s "$dir/issuer" ] || fail "no notarization key (AuthKey_<key id>.p8 and issuer) in $dir"
APPLE_API_KEY_PATH=$key
APPLE_API_KEY=$(basename "$key" .p8 | sed 's/^AuthKey_//')
APPLE_API_ISSUER=$(tr -d '[:space:]' < "$dir/issuer")
export APPLE_SIGNING_IDENTITY APPLE_API_KEY_PATH APPLE_API_KEY APPLE_API_ISSUER

# --ci: the .dmg is packed as on GitHub, without Finder arranging its window: Finder can keep the image busy, and the
# packing then fails.
pnpm tauri build --ci --bundles app,dmg "$@"
./scripts/check-signed.sh src-tauri/target/release/bundle/macos/Fabriq.app
