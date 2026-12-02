#!/usr/bin/env bash
set -euo pipefail

# Installs the system packages that the Playwright browsers in BROWSERS need, such as
# `chromium webkit`. CACHE_HIT is true when the workflow restored a .deb set into DEBS; the script
# installs that set offline and goes to the Ubuntu mirror only when no set was restored, the
# restored directory holds no .deb, or the set fails to install. After it downloads, installs and
# stages a non-empty set in DEBS, it writes `save=true` to GITHUB_OUTPUT, so the workflow saves
# that set as a new entry. A restored set that installs is never offered again.
: "${BROWSERS:?Set BROWSERS to the space-separated Playwright browsers}"
: "${DEBS:?Set DEBS to the .deb cache directory}"
: "${GITHUB_OUTPUT:?Set GITHUB_OUTPUT}"
cache_hit="${CACHE_HIT:-false}"
read -ra browsers <<<"$BROWSERS"
playwright="$PWD/packages/fuse/node_modules/.bin/playwright"
# apt's archive directory, where it keeps the .debs it downloads (/var/cache/apt/archives/).
archive=""
eval "$(apt-config shell archive Dir::Cache::archives/d)"
if [[ -z "$archive" ]]; then
  echo "apt-config reported no archive directory." >&2
  exit 1
fi
archive="${archive%/}"
shopt -s nullglob

# Both paths install from apt's own archive directory with --no-download, so the install is
# offline: it needs no index refresh and has no mirror to wait on, and a set apt finds
# incomplete fails here instead of being fetched. apt takes a .deb passed by path from the
# archive as it is; from anywhere else it must fetch the file in, which --no-download refuses.
install_from_archive() {
  local debs=("$archive"/*.deb)
  if ((${#debs[@]} == 0)); then return 0; fi
  sudo apt-get install -y --no-install-recommends --no-download "${debs[@]}"
}

# The mirror is only read here, and only to download: APT_CONFIG makes Playwright's
# `apt-get update && apt-get install` download-only, so stopping it never interrupts dpkg.
# Playwright owns the package list, and apt resolves it against this runner. apt's own timeout
# only notices a silent connection, not one trickling at 73 kB/s, so the download is bounded.
# `timeout` runs as root because apt does and a user cannot signal it.
#
# Healthy runs fetch the 139 MB set in 4-14 s, and 4 minutes still passes a mirror at about
# 0.6 MB/s. There is one attempt. A retry on the same mirror did not help on 2026-12-02 (merge run
# 41916918732), and a second mirror can fill the archive with two versions of one package, which
# the offline install then mixes.
download() {
  local config
  config="$(mktemp)"
  echo 'APT::Get::Download-Only "true";' >"$config"
  if sudo env "PATH=$PATH" "APT_CONFIG=$config" timeout --kill-after=30s 4m \
    "$playwright" install-deps "${browsers[@]}"; then
    return 0
  fi
  echo "::warning::Downloading Playwright system packages failed or took over 4 minutes"
  return 1
}

restored=("$DEBS"/*.deb)
if [[ "$cache_hit" == true ]] && ((${#restored[@]} == 0)); then
  echo "::warning::The restored system-package set holds no .deb; downloading it instead"
elif [[ "$cache_hit" == true ]]; then
  sudo apt-get clean
  sudo cp "${restored[@]}" "$archive"/
  if install_from_archive; then
    echo "Installed ${#restored[@]} cached system packages without downloading."
    exit 0
  fi
  echo "::warning::The cached system packages did not install; downloading them instead"
  sudo apt-get clean
fi

# A download leaves the archive as it is. The image ships it empty (runner-images cleanup.sh
# runs apt-get clean), and a restored set that failed to install cleans it above, so afterwards it
# holds only the .debs this download fetched.
download
install_from_archive

# The download resolved against this runner's installed packages, so its set is the one to save
# under this runner's key. The script empties DEBS first, so the saved set holds none of the
# restored .debs.
debs=("$archive"/*.deb)
if ((${#debs[@]} == 0)); then
  echo "Every Playwright system package was already installed; there is nothing to cache."
  exit 0
fi
rm -rf "$DEBS"
mkdir -p "$DEBS"
cp "${debs[@]}" "$DEBS"/
echo "save=true" >>"$GITHUB_OUTPUT"
