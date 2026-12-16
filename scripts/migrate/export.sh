#!/bin/bash
# Packs what timbr's development needs on another Mac into one zip: see README.md.
#   export.sh [--out <folder>] [--repo <folder>]
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
. "$HERE/lib.sh"
[ "$(uname)" = Darwin ] || die "this runs on macOS only."

OUT=$HOME/Desktop
REPO=$(cd "$HERE/../.." && pwd)
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT=$2; shift 2 ;;
    --repo) REPO=$(cd "$2" && pwd); shift 2 ;;
    *) die "unknown option $1" ;;
  esac
done
[ -d "$REPO/.git" ] || die "$REPO is not the repository's main folder."
DATA="$HOME/Library/Application Support/$APP_ID"
WEBKIT=$HOME/Library/WebKit/desktop/WebsiteData # the development build's interface settings
CLAUDE=$HOME/.claude
CLAUDE_PROJECT=$CLAUDE/projects/$(claude_folder "$REPO")
KEY=$HOME/.tauri/timbr-updater.key

title "1. Before packing"
for f in "$KEY" "$KEY.password" "$KEY.pub"; do
  [ -s "$f" ] || die "the update signing key is missing: $f"
done
ok "update signing key"
[ ! -e "$REPO/.git/index.lock" ] || die "git is working in $REPO. Try again when it is done."
if pgrep -qf 'src-tauri/target/[a-z]*/desktop|(Fabriq|Timbr)\.app/Contents/MacOS/'; then
  warn "Fabriq is running. Its latest change may be missing from the zip."
  ask "Go on anyway?" n || die "quit Fabriq, then start again."
fi
dirty=$(git -C "$REPO" status --porcelain | wc -l | tr -d ' ')
ok "$(git -C "$REPO" branch --show-current) at $(git -C "$REPO" log -1 --format=%h), $dirty uncommitted or new files (packed as they are)"

# Extra worktrees are not packed: their commits are (they are in .git), their uncommitted files are not.
while IFS= read -r tree; do
  [ "$tree" != "$REPO" ] && [ -d "$tree" ] && [ -n "$(git -C "$tree" status --porcelain 2>/dev/null)" ] || continue
  warn "uncommitted files in another worktree will not be packed: $tree"
done < <(git -C "$REPO" worktree list --porcelain | sed -n 's/^worktree //p')

title "2. What to pack"
history_kb=$(kb "$CLAUDE_PROJECT"); models_kb=$(kb "$DATA/models"); releases_kb=$(kb "$REPO/releases")
with_history=n with_models=n with_releases=n
if [ "$history_kb" -gt 1024 ]; then ask "Claude Code's past conversations about Fabriq ($(human "$history_kb"))?" y && with_history=y; fi
if [ "$models_kb" -gt 0 ]; then ask "Downloaded AI models ($(human "$models_kb"))? They can be downloaded again." n && with_models=y; fi
if [ "$releases_kb" -gt 0 ]; then ask "Downloaded installers in releases/ ($(human "$releases_kb"))?" n && with_releases=y; fi

need=$(du -sk -I node_modules -I target -I releases "$REPO" | awk '{ print $1 }')
need=$((need + $(kb "$DATA") - models_kb + 102400))
[ $with_history = y ] && need=$((need + history_kb))
[ $with_models = y ] && need=$((need + models_kb))
[ $with_releases = y ] && need=$((need + releases_kb))
mkdir -p "$OUT"
# The image, then the zip made from it: twice the size at most.
[ "$(free_kb "$OUT")" -gt $((need * 2)) ] || die "not enough free space in $OUT: up to $(human $((need * 2))) needed."

title "3. Password"
info "It protects the zip. Without it nothing can be restored: keep it in your password manager."
while :; do
  read_password "Password (12 characters or more)"; first=$PASSWORD
  [ ${#first} -ge 12 ] || { warn "too short."; [ -t 0 ] || exit 1; continue; }
  read_password "Again"
  [ "$first" = "$PASSWORD" ] && break
  warn "they differ."; [ -t 0 ] || exit 1
done
unset first

NAME=timbr-migration-$(date +%Y-%m-%d-%H%M)
WORK=$(cd "$(mktemp -d "$OUT/.timbr-export.XXXXXX")" && pwd -P) # as `mount` writes it
VOL=$WORK/volume
BOX=$WORK/$NAME
cleanup() {
  is_open "$VOL" && close_image "$VOL"
  rm -rf "${WORK:?}"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
mkdir -p "$VOL" "$BOX"

title "4. Packing (into the encrypted image)"
printf '%s' "$PASSWORD" | hdiutil create -quiet -size $((need * 12 / 10 / 1024 + 200))m -type SPARSE -fs APFS \
  -volname "Fabriq migration" -encryption AES-256 -stdinpass "$BOX/$IMAGE" || die "could not create the encrypted image."
open_image "$BOX/$IMAGE" "$VOL" || die "could not open the encrypted image."
chmod 700 "$VOL"

# Rebuilt on the new Mac: dependencies, builds, test reports.
skip=(--exclude '*/node_modules' --exclude './node_modules' --exclude '*/.DS_Store' --exclude './.DS_Store'
  --exclude './apps/desktop/src-tauri/target' --exclude './apps/desktop/src-tauri/binaries' --exclude './apps/desktop/dist'
  --exclude './e2e/test-results' --exclude './e2e/playwright-report' --exclude './.git/worktrees')
[ $with_releases = y ] || skip+=(--exclude './releases')
# bsdtar ends with an error when a file changes while it is read: the check below would not see it, so it stops here.
COPYFILE_DISABLE=1 tar -C "$REPO" "${skip[@]}" -czf "$VOL/repo.tar.gz" . || die "a file of the repository changed while packing. Close what works on it, then start again."
ok "repository ($(human "$(kb "$VOL/repo.tar.gz")") compressed)"

mkdir -p "$VOL/tauri"
cp -p "$KEY" "$KEY.password" "$KEY.pub" "$VOL/tauri/"
ok "update signing key"

if [ -d "$DATA" ]; then
  skip=(--exclude './timbr.db*' --exclude './downloads' --exclude './window-space.json' --exclude './.window-state.json' --exclude './.DS_Store')
  [ $with_models = y ] || skip+=(--exclude './models')
  COPYFILE_DISABLE=1 tar -C "$DATA" "${skip[@]}" -czf "$VOL/app-data.tar.gz" . || die "Fabriq's data changed while packing. Quit Fabriq, then start again."
  # SQLite's own copy: the .db file alone misses the changes still in its journal.
  if [ -f "$DATA/timbr.db" ]; then
    sqlite3 -readonly "$DATA/timbr.db" ".timeout 5000" ".backup '$VOL/timbr.db'" || die "could not copy Fabriq's database."
    [ "$(sqlite3 "$VOL/timbr.db" 'pragma integrity_check')" = ok ] || die "the copy of Fabriq's database is damaged."
    ok "Fabriq's data: $(sqlite3 "$VOL/timbr.db" 'select count(*) from projects') project(s), $(human "$(kb "$VOL/app-data.tar.gz")")"
    # .timbr files kept outside the repository.
    mkdir "$VOL/linked"; n=0
    while IFS= read -r file; do
      case "$file" in "$REPO"/* | '') continue ;; esac
      [ -f "$file" ] || { warn "project file not found, left out: $file"; continue; }
      n=$((n + 1)); cp -p "$file" "$VOL/linked/$n"; printf '%s\n' "$file" > "$VOL/linked/$n.path"
    done < <(sqlite3 "$VOL/timbr.db" 'select distinct file_path from projects where file_path is not null')
    [ $n -eq 0 ] || ok "$n .timbr file(s) kept elsewhere"
  fi
else
  warn "no Fabriq data on this Mac"
fi
if [ -d "$WEBKIT/Default" ]; then
  COPYFILE_DISABLE=1 tar -C "$WEBKIT" -czf "$VOL/webkit.tar.gz" Default && ok "interface settings (language, exports)"
fi

: > "$VOL/keychain"
accounts=$(keychain_accounts | sort -u)
if [ -n "$accounts" ]; then
  info "macOS now asks to read Fabriq's keys in the Keychain: your Mac password, then Allow."
  while IFS= read -r account; do
    case "$account" in *[!A-Za-z0-9:_.-]*) warn "key with an unexpected name left out"; continue ;; esac
    if hex=$(keychain_read_hex "$account") && [ -n "$hex" ]; then
      printf '%s %s\n' "$account" "$hex" >> "$VOL/keychain"; ok "key $account"
    else
      warn "key $account was not read: enter it again in Fabriq on the new Mac"
    fi
  done <<< "$accounts"
  unset hex
fi

mkdir -p "$VOL/claude"
if [ -d "$CLAUDE_PROJECT" ]; then
  if [ $with_history = y ]; then
    # Conversations still open grow while they are read: that is fine, they are text added at the end.
    COPYFILE_DISABLE=1 tar -C "$CLAUDE_PROJECT" -czf "$VOL/claude/project.tar.gz" . 2>/dev/null || [ $? -eq 1 ]
    ok "Claude Code: memory and conversations"
  elif [ -d "$CLAUDE_PROJECT/memory" ]; then
    COPYFILE_DISABLE=1 tar -C "$CLAUDE_PROJECT" -czf "$VOL/claude/project.tar.gz" ./memory
    ok "Claude Code: memory"
  fi
fi
[ ! -f "$CLAUDE/CLAUDE.md" ] || cp -p "$CLAUDE/CLAUDE.md" "$VOL/claude/"
[ ! -d "$CLAUDE/skills/graphify" ] || COPYFILE_DISABLE=1 tar -C "$CLAUDE/skills" -chzf "$VOL/claude/skills.tar.gz" graphify

{
  printf 'OLD_HOME=%q\nOLD_REPO=%q\n' "$HOME" "$REPO"
  printf 'GIT_NAME=%q\nGIT_EMAIL=%q\n' "$(git -C "$REPO" config user.name || true)" "$(git -C "$REPO" config user.email || true)"
  printf 'GIT_HEAD=%q\nGIT_DIRTY=%q\n' "$(git -C "$REPO" rev-parse HEAD)" "$dirty"
} > "$VOL/manifest.env"

# Versions and package names only, readable without the password (setup.sh --check).
sdk=$HOME/Library/Android/sdk
packages=
if [ -d "$sdk" ]; then
  packages=$(find "$sdk" -maxdepth 5 -name package.xml -not -path '*/.*' -exec sed -n 's/.*<localPackage[^>]* path="\([^"]*\)".*/\1/p' {} + | grep -v 'android-tv' | sort -u | tr '\n' ' ')
fi
{
  printf 'NODE_VERSION=%q\n' "$(sed -n 's/.*node-version: *\([0-9.]*\).*/\1/p' "$REPO/.github/workflows/macos.yml" | head -1)"
  [ -z "$packages" ] || printf 'ANDROID_PACKAGES=%q\n' "${packages% }"
} > "$BOX/tools.env"

title "5. Checking"
(cd "$VOL" && find . -type f -not -path './.*' -not -name SHA256SUMS -print0 | sort -z | xargs -0 shasum -a 256 > SHA256SUMS)
close_image "$VOL"
open_image "$BOX/$IMAGE" "$VOL" -readonly || die "the encrypted image does not open again."
(cd "$VOL" && shasum -a 256 -c --quiet SHA256SUMS) || die "the packed files are damaged."
close_image "$VOL"
ok "$(human "$(kb "$BOX/$IMAGE")"), opens with the password, every file intact"

shasum -a 256 < "$BOX/$IMAGE" | cut -d' ' -f1 > "$BOX/$IMAGE.sha256"
cp "$HERE/setup.sh" "$HERE/lib.sh" "$HERE/verify-key.mjs" "$BOX/"
cat > "$BOX/README.txt" <<'TXT'
Fabriq: setting up a new Mac

1. Open Terminal (⌘Space, "Terminal").
2. Type   bash   and a space, drag the file setup.sh of this folder into the window, press Return.
3. Type the password chosen when this zip was made, then answer the questions.

It can be stopped (Ctrl+C) and started again: it goes on where it was, and never overwrites a file.
To only see what this Mac is missing, add   --check   at the end of the line.

payload.sparseimage holds the signing key, the AI keys and your projects, encrypted. Once everything works on the new
Mac, delete the zip and this folder everywhere.
TXT
(cd "$WORK" && zip -q -0 -r "$NAME.zip" "$NAME")
mv "$WORK/$NAME.zip" "$OUT/"
chmod 600 "$OUT/$NAME.zip"
title "Done: $OUT/$NAME.zip ($(human "$(kb "$OUT/$NAME.zip")"))"
info "Copy it to the new Mac, open it, and follow README.txt."
