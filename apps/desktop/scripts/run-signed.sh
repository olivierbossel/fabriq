#!/bin/sh
# Runs a program built by cargo on macOS (the runner of src-tauri/.cargo/config.toml).
#
# A fresh build has an ad hoc signature, which changes with each build: the keychain takes it for another program and
# asks for the login password again, whatever was allowed before. Signed with a certificate, the app stays the same one,
# and "Always Allow" lasts.
#
# The certificate: TIMBR_DEV_SIGN_IDENTITY (a name or SHA-1; "-": do not sign), else the first "Apple Development" one of
# the keychain. Without any, the app runs as built.
program=$1
[ "$(basename "$program")" = desktop ] || exec "$@" # tests and examples run as built

identity=${TIMBR_DEV_SIGN_IDENTITY:-$(security find-identity -v -p codesigning 2>/dev/null | sed -n 's/.*) \([0-9A-F]\{40\}\) "Apple Development.*/\1/p' | head -n 1)}
if [ -z "$identity" ]; then
  echo "[sign] no Apple Development certificate: the keychain will ask again after each build" >&2
elif [ "$identity" != - ]; then
  codesign --force --sign "$identity" --identifier ch.timbr.desktop.dev --timestamp=none "$program" 2>/dev/null ||
    echo "[sign] signing failed: the keychain will ask again after each build" >&2
fi
exec "$@"
