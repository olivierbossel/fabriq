#!/bin/bash
# Sets up timbr's development on this Mac from the zip made by export.sh: see README.md.
#   setup.sh                 restore the files, install what is missing, check
#   setup.sh --check         only say what is present and what is missing
#   setup.sh --restore-only  restore the files, install nothing
#   --repo <folder>          where the project goes, without asking
# Can be stopped and started again. Never overwrites a file it did not put there itself.
set -o pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
. "$HERE/lib.sh"
# shellcheck disable=SC1091
[ ! -f "$HERE/tools.env" ] || . "$HERE/tools.env"

MODE=all REPO=
while [ $# -gt 0 ]; do
  case "$1" in
    --check) MODE=check; shift ;;
    --restore-only) MODE=restore; shift ;;
    --repo) REPO=$2; shift 2 ;;
    *) die "unknown option $1" ;;
  esac
done
[ "$(uname)" = Darwin ] || die "this runs on macOS only."
[ "$(id -u)" != 0 ] || die "start it without sudo: it asks for your password when it needs it."

DATA="$HOME/Library/Application Support/$APP_ID"
WEBKIT=$HOME/Library/WebKit/desktop/WebsiteData
STATE=$HOME/.timbr-migration # what was restored, so a second run does not take it for someone else's
SDK=$HOME/Library/Android/sdk
STUDIO="/Applications/Android Studio.app"
BREW=/opt/homebrew/bin/brew
TODO=() KEPT=()
todo() { TODO+=("$*"); warn "$*"; }
kept() { KEPT+=("$*"); warn "kept as it was: $*"; }

# New tools are found without opening another Terminal window.
load_paths() {
  [ ! -x $BREW ] || eval "$($BREW shellenv)"
  export NVM_DIR="$HOME/.nvm"
  # Not `nvm use`: it leaves the version where it was in PATH, behind Homebrew's own Node.
  PATH=$NVM_DIR/versions/node/v$NODE_VERSION/bin:$HOME/.local/bin:$HOME/.cargo/bin:$PATH
  export PATH
}
# Adds a line to the shell's start file, once.
profile_line() { grep -qsF "$1" "$HOME/.zprofile" || printf '\n%s\n' "$1" >> "$HOME/.zprofile"; }

# --- Tools: has_<tool> checks, install_<tool> installs ---
has() { command -v "$1" >/dev/null 2>&1; }
has_clt() { xcode-select -p >/dev/null 2>&1 && xcrun --find clang >/dev/null 2>&1; }
has_brew() { [ -x $BREW ]; }
has_cmake() { has cmake; }
has_gh() { has gh; }
has_actionlint() { has actionlint; }
has_node() { [ "$(node --version 2>/dev/null)" = "v$NODE_VERSION" ]; }
has_pnpm() { has pnpm; }
has_rust() { has cargo && cargo --version >/dev/null 2>&1; }
has_openspec() { has openspec; }
has_claude() { has claude; }
has_xcode() { [ -d /Applications/Xcode.app ] && case "$(xcode-select -p 2>/dev/null)" in /Applications/Xcode.app/*) xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1 ;; *) false ;; esac; }
has_ios() { grep -q '^iOS' <<< "$(xcrun simctl list runtimes 2>/dev/null)"; }
has_studio() { [ -d "$STUDIO" ]; }
sdk_missing() {
  local package
  for package in $ANDROID_PACKAGES "cmdline-tools;latest"; do [ -f "$SDK/${package//;//}/source.properties" ] || printf '%s\n' "$package"; done | sort -u
}
has_sdk() { [ -z "$(sdk_missing)" ]; }
has_avd() { [ -d "$HOME/.android/avd/$ANDROID_AVD.avd" ]; }
has_docker() { [ -d /Applications/OrbStack.app ] || [ -d /Applications/Docker.app ]; }

install_clt() {
  xcode-select --install >/dev/null 2>&1
  info "a window of macOS opened: click Install. Waiting until it is done (5 to 20 minutes)…"
  local tries=0
  until has_clt; do sleep 10; tries=$((tries + 1)); [ $tries -lt 360 ] || return 1; done
}
install_brew() {
  local script
  script=$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh) || return 1
  # shellcheck disable=SC2016
  /bin/bash -c "$script" && profile_line 'eval "$(/opt/homebrew/bin/brew shellenv)"'
}
install_cmake() { $BREW install cmake; }
install_gh() { $BREW install gh; }
install_actionlint() { $BREW install actionlint; }
install_pnpm() { $BREW install pnpm; }
install_node() {
  if [ ! -s "$HOME/.nvm/nvm.sh" ]; then
    local script
    script=$(curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh) || return 1
    touch "$HOME/.zprofile"
    PROFILE="$HOME/.zprofile" /bin/bash -c "$script" || return 1
  fi
  # shellcheck disable=SC1091
  . "$HOME/.nvm/nvm.sh" --no-use
  nvm install "$NODE_VERSION" && { [ -s "$HOME/.nvm/alias/default" ] || nvm alias default "$NODE_VERSION"; }
}
install_rust() {
  local script
  script=$(curl --proto '=https' --tlsv1.2 -fsSL https://sh.rustup.rs) || return 1
  sh -c "$script" rustup -y
}
install_openspec() { npm install -g @fission-ai/openspec; }
install_claude() {
  local script
  script=$(curl -fsSL https://claude.ai/install.sh) || return 1
  # shellcheck disable=SC2016
  /bin/bash -c "$script" && profile_line 'export PATH="$HOME/.local/bin:$PATH"'
}
install_xcode() {
  if [ ! -d /Applications/Xcode.app ]; then
    info "Xcode comes from the App Store (several GB): sign in there first if you have not."
    has mas || $BREW install mas
    if ! mas install 497799835; then
      open 'macappstore://apps.apple.com/app/id497799835'
      info "The App Store opened on Xcode: click Get, and wait for the end of the download."
      [ -t 0 ] && read -r -p "  Press Return when Xcode is installed. "
    fi
    [ -d /Applications/Xcode.app ] || return 1
  fi
  info "Your Mac password, then Apple's licence: read it, and accept it if you agree."
  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer && sudo xcodebuild -license && sudo xcodebuild -runFirstLaunch
}
install_ios() { xcodebuild -downloadPlatform iOS; }
install_studio() { $BREW install --cask android-studio; }
install_sdk() {
  export JAVA_HOME="$STUDIO/Contents/jbr/Contents/Home"
  [ -x "$JAVA_HOME/bin/java" ] || { info "Android Studio is needed first."; return 1; }
  mkdir -p "$SDK"
  local manager="$SDK/cmdline-tools/latest/bin/sdkmanager" package
  if [ ! -x "$manager" ]; then
    $BREW install --cask android-commandlinetools || return 1
    info "Google's licences: read them, and accept them if you agree."
    "$(brew --prefix)/share/android-commandlinetools/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" 'cmdline-tools;latest' || return 1
  fi
  "$manager" --sdk_root="$SDK" --licenses || return 1
  for package in $(sdk_missing); do
    info "$package"
    "$manager" --sdk_root="$SDK" "$package" </dev/null || warn "$package was not installed (withdrawn by Google?)"
  done
  has_sdk
}
install_avd() {
  export JAVA_HOME="$STUDIO/Contents/jbr/Contents/Home"
  echo no | "$SDK/cmdline-tools/latest/bin/avdmanager" create avd -n "$ANDROID_AVD" -k "$ANDROID_AVD_IMAGE" -d medium_phone
}
install_docker() { $BREW install --cask orbstack; }

BASE="clt|Xcode command line tools
brew|Homebrew
node|Node $NODE_VERSION (nvm)
pnpm|pnpm
rust|Rust
cmake|cmake (builds llama-server)
gh|GitHub command line
actionlint|actionlint (checks the release workflows)
openspec|OpenSpec
claude|Claude Code"
MOBILE="xcode|Xcode, complete (about 12 GB)
ios|iOS simulator (about 8 GB)
studio|Android Studio (about 3 GB)
sdk|Android SDK packages (about 8 GB)
avd|Android emulator $ANDROID_AVD
docker|OrbStack (Docker, for the shared folder tests)"

report() { # list, optional?
  local tool label
  while IFS='|' read -r tool label; do
    if "has_$tool"; then ok "$label"; elif [ -n "$2" ]; then info "${D}–${N} $label ${D}(optional)${N}"; else warn "$label: missing"; fi
  done <<< "$1"
}
install() { # tool label
  "has_$1" && { ok "$2"; return 0; }
  info "${B}Installing $2…${N}"
  "install_$1"
  load_paths
  if "has_$1"; then ok "$2"; else todo "$2 was not installed. Start setup.sh again to retry."; return 1; fi
}

load_paths
title "This Mac"
if [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ]; then ok "Apple Silicon"; else die "an Apple Silicon Mac is needed."; fi
info "macOS $(sw_vers -productVersion), $(human "$(free_kb "$HOME")") free"
report "$BASE" ''
report "$MOBILE" optional
[ $MODE != check ] || exit 0
[ "$(free_kb "$HOME")" -gt 26214400 ] || { warn "less than 25 GB free: Fabriq's builds alone take about 16 GB."; ask "Go on anyway?" n || exit 1; }

# --- Files ---
title "Opening the zip's content"
[ -f "$HERE/$IMAGE" ] || die "$IMAGE is not next to setup.sh. Start the setup.sh of the opened zip."
[ "$(shasum -a 256 < "$HERE/$IMAGE" | cut -d' ' -f1)" = "$(cat "$HERE/$IMAGE.sha256")" ] || die "$IMAGE is damaged or incomplete. Copy the zip again."
# The real path, as `mount` writes it.
VOL=$(cd "$(mktemp -d "${TMPDIR:-/tmp}/timbr-setup.XXXXXX")" && pwd -P)
# Left open by a run that was killed: it would not open a second time.
close_leftover "$HERE/$IMAGE"
cleanup() {
  is_open "$VOL" && close_image "$VOL"
  rmdir "$VOL" 2>/dev/null
}
trap cleanup EXIT
trap 'exit 130' INT TERM
for attempt in 1 2 3; do
  read_password "Password of the zip"
  open_image "$HERE/$IMAGE" "$VOL" -readonly && break
  [ "$attempt" -lt 3 ] || die "the password does not open it."
  warn "that password does not open it."
done
unset PASSWORD
(cd "$VOL" && shasum -a 256 -c --quiet SHA256SUMS) || die "the content is damaged. Make the zip again."
. "$VOL/manifest.env"
ok "every file intact"

mkdir -p "$STATE" && chmod 700 "$STATE"
restored() { grep -qsxF "$1" "$STATE/restored"; }
mark() { printf '%s\n' "$1" >> "$STATE/restored"; }
new_path() { # where a path of the old Mac is on this one
  case "$1" in
    "$OLD_REPO"/*) printf '%s' "$REPO${1#"$OLD_REPO"}" ;;
    "$OLD_HOME"/*) printf '%s' "$HOME${1#"$OLD_HOME"}" ;;
    *) printf '%s' "$1" ;;
  esac
}
# A file, unless another one is there. It gets its name once it is complete. Fails when it can't be placed.
place_file() { # source destination
  if [ -e "$2" ]; then
    if cmp -s "$1" "$2"; then ok "$2"; elif restored "$2"; then ok "$2 (changed since)"; else kept "$2"; fi
    return 0
  fi
  mkdir -p "$(dirname "$2")" 2>/dev/null && cp -p "$1" "$2.timbr-partial" 2>/dev/null && mv "$2.timbr-partial" "$2" && mark "$2" && ok "$2"
}
# A folder goes in whole, or not at all when there is already something in it.
free_place() { # destination
  restored "$1" && [ -d "$1" ] && { ok "$1"; return 1; }
  if [ -d "$1" ]; then
    rm -f "$1/.DS_Store"
    rmdir "$1" 2>/dev/null || { kept "$1"; return 1; }
  fi
  [ ! -e "$1" ] || { kept "$1"; return 1; }
}
unpack() { # archive folder
  rm -rf "${2:?}.timbr-partial" && mkdir -p "$2.timbr-partial" && tar -xpzf "$1" -C "$2.timbr-partial" || die "could not write $2 (disk full?). Start setup.sh again after making room."
}

title "Restoring the files"
if [ -z "$REPO" ]; then
  # The folder chosen by an earlier run, else the same place as on the old Mac.
  if [ -s "$STATE/repo" ]; then
    REPO=$(cat "$STATE/repo")
  else
    case "$OLD_REPO" in "$OLD_HOME"/*) REPO=$HOME${OLD_REPO#"$OLD_HOME"} ;; *) REPO=$HOME/timbr ;; esac
  fi
  printf '  Folder of the project [%s]: ' "$REPO"
  read -r answer || true
  [ -t 0 ] || printf '\n'
  [ -z "$answer" ] || REPO=${answer/#\~/$HOME}
fi
case "$REPO" in /*) ;; *) die "give the whole path of the folder, starting with / or ~." ;; esac
REPO=${REPO%/}
case "$REPO" in *[!A-Za-z0-9/._-]*) die "choose a folder without spaces or accents in its path: some of the project's tests and builds do not accept them." ;; esac
if free_place "$REPO"; then
  unpack "$VOL/repo.tar.gz" "$REPO"
  [ "$(git -C "$REPO.timbr-partial" rev-parse HEAD 2>/dev/null)" = "$GIT_HEAD" ] || ! has_clt || die "the restored repository is not at the expected commit."
  mv "$REPO.timbr-partial" "$REPO" && mark "$REPO" && ok "$REPO"
fi
printf '%s\n' "$REPO" > "$STATE/repo"

mkdir -p "$HOME/.tauri" && chmod 700 "$HOME/.tauri"
for file in "$VOL"/tauri/*; do
  place_file "$file" "$HOME/.tauri/$(basename "$file")" || todo "could not write the signing key in ~/.tauri"
done
chmod 600 "$HOME"/.tauri/timbr-updater.key*

sql() { printf '%s' "$1" | sed "s/'/''/g"; }
move_path() { # database old new
  sqlite3 "$1" "UPDATE projects SET file_path = '$(sql "$3")' WHERE file_path = '$(sql "$2")';
    UPDATE OR REPLACE recent_files SET path = '$(sql "$3")' WHERE path = '$(sql "$2")';"
}
if [ -f "$VOL/app-data.tar.gz" ] && free_place "$DATA"; then
  unpack "$VOL/app-data.tar.gz" "$DATA"
  if [ -f "$VOL/timbr.db" ]; then
    db=$DATA.timbr-partial/timbr.db
    cp "$VOL/timbr.db" "$db" && chmod 600 "$db" || die "could not write Fabriq's database (disk full?)."
    for path in "$VOL"/linked/*.path; do
      [ -f "$path" ] || continue
      old=$(cat "$path"); new=$(new_path "$old")
      if ! place_file "${path%.path}" "$new"; then
        new="$HOME/Documents/Timbr/$(basename "$old")"
        place_file "${path%.path}" "$new" || todo "could not write the project file $(basename "$old")"
      fi
      [ "$old" = "$new" ] || move_path "$db" "$old" "$new" || die "could not correct the paths in Fabriq's database."
    done
    while IFS= read -r old; do
      new=$(new_path "$old")
      [ "$old" = "$new" ] || move_path "$db" "$old" "$new" || die "could not correct the paths in Fabriq's database."
    done < <(sqlite3 "$db" 'SELECT file_path FROM projects WHERE file_path IS NOT NULL UNION SELECT path FROM recent_files')
    [ "$(sqlite3 "$db" 'pragma integrity_check')" = ok ] || die "Fabriq's restored database is damaged."
  fi
  mv "$DATA.timbr-partial" "$DATA" && mark "$DATA" && ok "Fabriq's data"
fi
if [ -f "$VOL/webkit.tar.gz" ] && free_place "$WEBKIT/Default"; then
  unpack "$VOL/webkit.tar.gz" "$WEBKIT/Default"
  mv "$WEBKIT/Default.timbr-partial/Default" "$WEBKIT/Default" && rmdir "$WEBKIT/Default.timbr-partial" && mark "$WEBKIT/Default" && ok "Fabriq's interface settings"
fi

while read -r account hex; do
  [ -n "$account" ] || continue
  if keychain_has "$account"; then ok "key $account (already in the Keychain)"
  elif keychain_write_hex "$account" "$hex"; then ok "key $account"
  else todo "the key $account could not be put in the Keychain: enter it again in Fabriq."; fi
done < "$VOL/keychain"
unset hex

if [ -f "$VOL/claude/project.tar.gz" ]; then
  # Claude may already have been used here: only what is missing is added.
  project=$HOME/.claude/projects/$(claude_folder "$REPO")
  unpack "$VOL/claude/project.tar.gz" "$project"
  mkdir -p "$project"
  if [ -f "$project/memory/MEMORY.md" ] && ! restored "$project" && ! cmp -s "$project/memory/MEMORY.md" "$project.timbr-partial/memory/MEMORY.md"; then
    kept "$project/memory/MEMORY.md"
  fi
  /usr/bin/rsync -a --ignore-existing "$project.timbr-partial/" "$project/" && rm -rf "${project:?}.timbr-partial"
  restored "$project" || mark "$project"
  ok "Claude Code's memory of Fabriq"
fi
[ ! -f "$VOL/claude/CLAUDE.md" ] || place_file "$VOL/claude/CLAUDE.md" "$HOME/.claude/CLAUDE.md"
if [ -f "$VOL/claude/skills.tar.gz" ] && free_place "$HOME/.claude/skills/graphify"; then
  skill=$HOME/.claude/skills/graphify
  unpack "$VOL/claude/skills.tar.gz" "$skill"
  mv "$skill.timbr-partial/graphify" "$skill" && rmdir "$skill.timbr-partial" && mark "$skill" && ok "graphify skill"
fi
cleanup
trap - EXIT

# --- Tools, accounts, project ---
if [ $MODE = all ]; then
  title "Tools"
  while IFS='|' read -r tool label <&3; do
    install "$tool" "$label" || case $tool in clt | brew | node) die "$label is needed for everything else. Start setup.sh again once it is fixed." ;; esac
  done 3<<< "$BASE"

  title "Accounts"
  if [ -n "$GIT_NAME" ] && ! git -C "$REPO" config user.name >/dev/null; then git -C "$REPO" config user.name "$GIT_NAME"; fi
  if [ -n "$GIT_EMAIL" ] && ! git -C "$REPO" config user.email >/dev/null; then git -C "$REPO" config user.email "$GIT_EMAIL"; fi
  if has_gh && ! gh auth status >/dev/null 2>&1; then
    info "GitHub: choose SSH and let it create a new key for this Mac, then sign in in the browser."
    gh auth login --hostname github.com --git-protocol ssh --web
  fi
  if has_gh && gh auth status >/dev/null 2>&1; then
    ok "GitHub account"
    # GitHub's own host keys, asked over HTTPS, so the first connection has nothing to confirm.
    mkdir -p "$HOME/.ssh" && chmod 700 "$HOME/.ssh"
    ssh-keygen -F github.com >/dev/null 2>&1 || gh api meta --jq '.ssh_keys[] | "github.com " + .' >> "$HOME/.ssh/known_hosts"
    if git -C "$REPO" ls-remote --exit-code origin HEAD >/dev/null 2>&1; then ok "access to the repository"; else todo "GitHub refuses the repository over SSH. Run: gh ssh-key add ~/.ssh/id_ed25519.pub"; fi
    secrets=$(cd "$REPO" && gh secret list 2>/dev/null | cut -f1)
    for secret in RELEASES_TOKEN TAURI_SIGNING_PRIVATE_KEY TAURI_SIGNING_PRIVATE_KEY_PASSWORD; do
      grep -qx "$secret" <<< "$secrets" || todo "the secret $secret is missing in the repository: see docs/RELEASING.md."
    done
  else
    todo "sign in to GitHub: gh auth login"
  fi

  title "Project"
  cd "$REPO" || die "cannot open $REPO"
  if pnpm install --frozen-lockfile; then ok "dependencies"; else todo "pnpm install failed in $REPO"; fi
  if pnpm --filter @timbr/e2e exec playwright install chromium; then ok "browser of the e2e tests"; else todo "run: pnpm --filter @timbr/e2e exec playwright install chromium"; fi
  # With Xcode older than the command line tools, macOS pairs Xcode's linker with their newer SDK, and nothing links.
  sdk=$(xcode-select -p)/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk
  if (if [ -d "$sdk" ]; then export SDKROOT="$sdk"; fi; pnpm --filter @timbr/desktop fetch:llama-server); then ok "llama-server"; else todo "run: pnpm --filter @timbr/desktop fetch:llama-server"; fi

  title "Mobile tools and Docker (optional)"
  info "Fabriq does not need them today."
  while IFS='|' read -r tool label <&3; do
    if "has_$tool"; then ok "$label"; continue; fi
    case $tool in
      ios) has_xcode || continue ;;
      sdk) has_studio || continue ;;
      avd) has_sdk || continue ;;
    esac
    ask "Install $label?" n && install "$tool" "$label"
  done 3<<< "$MOBILE"

  title "Final check"
  if pnpm typecheck >"$STATE/typecheck.log" 2>&1; then ok "type check"; else todo "the type check fails: $STATE/typecheck.log"; fi
  if pnpm test >"$STATE/test.log" 2>&1; then ok "tests"; else todo "tests fail: $STATE/test.log"; fi
  probe=$(mktemp -d "${TMPDIR:-/tmp}/timbr-sign.XXXXXX")
  echo timbr > "$probe/probe"
  # Through the environment: neither the key nor its password is in the list of running processes.
  if (cd apps/desktop && unset TAURI_SIGNING_PRIVATE_KEY && TAURI_SIGNING_PRIVATE_KEY_PATH="$HOME/.tauri/timbr-updater.key" \
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD="$(cat "$HOME/.tauri/timbr-updater.key.password")" pnpm tauri signer sign "$probe/probe") >/dev/null 2>&1 &&
    node "$HERE/verify-key.mjs" "$probe/probe" apps/desktop/src-tauri/tauri.conf.json; then
    ok "the signing key makes updates that installed copies accept"
  else
    todo "the signing key in ~/.tauri does not match the app: do not release from this Mac."
  fi
  rm -rf "${probe:?}"
fi

title "Done"
if [ ${#KEPT[@]} -gt 0 ]; then
  info "Already on this Mac, different, and left alone:"
  for line in "${KEPT[@]}"; do info "  - $line"; done
fi
if [ ${#TODO[@]} -gt 0 ]; then
  info "Still to do (then start setup.sh again if needed):"
  for line in "${TODO[@]}"; do info "  - $line"; done
fi
info "Open a new Terminal window, then: cd \"$REPO\" && pnpm dev"
info "Fabriq asks once for each key in the Keychain: choose Always Allow."
info "Sign in to Claude Code with: claude"
info "Once everything works, delete the zip and its folder on both Macs."
[ ${#TODO[@]} -eq 0 ]
