#!/bin/sh
# Checks that a built macOS app opens without a warning on another Mac: signed, notarized, the ticket attached.
#   check-signed.sh <path to Fabriq.app>
set -eu
app=$1
codesign --verify --deep --strict --verbose=2 "$app"
codesign -dv --verbose=2 "$app" 2>&1 | grep '^Authority=Developer ID Application'
xcrun stapler validate "$app"
# The source, not only "accepted": a Mac with Gatekeeper turned off accepts any app.
spctl --assess --type execute --verbose=2 "$app" 2>&1 | grep '^source=Notarized Developer ID$'
