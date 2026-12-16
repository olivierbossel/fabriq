# shellcheck shell=bash disable=SC2034
# Shared by export.sh and setup.sh. Plain bash 3.2: what a new Mac has.

# Used when the zip brings no tools.env (setup.sh --check run from the repository).
NODE_VERSION=24.19.0
ANDROID_PACKAGES="platform-tools emulator cmdline-tools;latest platforms;android-36 build-tools;36.0.0 system-images;android-36;google_apis_playstore;arm64-v8a"
ANDROID_AVD=Medium_Phone
ANDROID_AVD_IMAGE="system-images;android-36;google_apis_playstore;arm64-v8a"

APP_ID=ch.timbr.desktop # the app's data folder and its Keychain service (src-tauri/src/secrets.rs)
IMAGE=payload.sparseimage
# Another keychain than the login one, for tests.
KEYCHAIN=${TIMBR_MIGRATE_KEYCHAIN:-}

if [ -t 1 ]; then B=$'\033[1m' G=$'\033[32m' Y=$'\033[33m' R=$'\033[31m' D=$'\033[2m' N=$'\033[0m'; else B='' G='' Y='' R='' D='' N=''; fi
title() { printf '\n%s%s%s\n' "$B" "$*" "$N"; }
ok() { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
warn() { printf '  %s!%s %s\n' "$Y" "$N" "$*"; }
info() { printf '  %s\n' "$*"; }
die() { printf '\n%sStopped:%s %s\n' "$R" "$N" "$*" >&2; exit 1; }

# ask "Question" y|n : Return takes the default.
ask() {
  local hint=y/N answer=
  [ "$2" = y ] && hint=Y/n
  printf '  %s [%s] ' "$1" "$hint"
  read -r answer || true
  [ -t 0 ] || printf '\n'
  case "${answer:-$2}" in [yYoO]*) return 0 ;; *) return 1 ;; esac
}

# Reads a password into PASSWORD without showing it.
read_password() {
  printf '  %s: ' "$1"
  IFS= read -rs PASSWORD || true
  printf '\n'
}

kb() { du -sk "$@" 2>/dev/null | awk '{ n += $1 } END { print n + 0 }'; }
human() { awk -v k="$1" 'BEGIN { if (k >= 1048576) printf "%.1f GB", k / 1048576; else printf "%d MB", (k + 1023) / 1024 }'; }
free_kb() { df -k "$1" | awk 'NR == 2 { print $4 }'; }

# Opens the encrypted image on a folder; the password goes through standard input.
open_image() { # image folder [options]
  local image=$1 dir=$2
  shift 2
  printf '%s' "$PASSWORD" | hdiutil attach -quiet -stdinpass -nobrowse -mountpoint "$dir" "$@" "$image" 2>/dev/null
}
is_open() { grep -qF "$1 " <<< "$(mount)"; }
close_image() { hdiutil detach -quiet "$1" 2>/dev/null || { sleep 2; hdiutil detach -quiet -force "$1"; }; }
close_leftover() { # image
  local disk
  disk=$(hdiutil info | awk -v image="$1" '
    /^image-path/ { path = $0; sub(/^image-path *: */, "", path) }
    /^\/dev\/disk[0-9]+[ \t]/ && path == image && !found { print $1; found = 1 }')
  [ -z "$disk" ] || close_image "$disk"
}

# The accounts timbr stores in the Keychain (attributes only: no secret is read here).
keychain_accounts() {
  # shellcheck disable=SC2086
  security dump-keychain ${KEYCHAIN:+"$KEYCHAIN"} 2>/dev/null | awk -v service="$APP_ID" '
    /^keychain:/ { account = "" }
    /"acct"<blob>="/ { account = $0; sub(/^.*"acct"<blob>="/, "", account); sub(/"$/, "", account) }
    /"svce"<blob>="/ { s = $0; sub(/^.*"svce"<blob>="/, "", s); sub(/"$/, "", s); if (s == service && account != "") print account }'
}
keychain_has() { security find-generic-password -s "$APP_ID" -a "$1" ${KEYCHAIN:+"$KEYCHAIN"} >/dev/null 2>&1; }

# A secret in hexadecimal, on standard output (into a pipe or the encrypted image only).
keychain_read_hex() {
  security find-generic-password -s "$APP_ID" -a "$1" -g ${KEYCHAIN:+"$KEYCHAIN"} 2>&1 >/dev/null | awk '
    /^password: 0x/ { sub(/^password: 0x/, ""); print "hex " $1; exit }
    /^password: "/ { sub(/^password: "/, ""); sub(/"$/, ""); print "txt " $0; exit }' | {
    IFS= read -r line || exit 1
    case "$line" in
      hex\ *) printf '%s' "${line#hex }" ;;
      *) printf '%s' "${line#txt }" | xxd -p | tr -d '\n' ;;
    esac
  }
}
# Through `security -i`, so the secret is never in the list of running processes.
keychain_write_hex() {
  printf 'add-generic-password -s "%s" -a "%s" -X %s %s\n' "$APP_ID" "$1" "$2" "${KEYCHAIN:+\"$KEYCHAIN\"}" | security -i >/dev/null 2>&1
  keychain_has "$1"
}

# Claude Code names a project's folder after its path.
claude_folder() { printf '%s' "$1" | sed 's/[^A-Za-z0-9]/-/g'; }
