#!/usr/bin/env bash
# Puts the Ubuntu packages Playwright's browsers need into apt's own download
# folder: from the saved copy where it's still good, otherwise downloaded with
# a time cap and retries. Installs nothing (see action.yml).
set -uo pipefail
saved="$HOME/.cache/browser-packages"
archives=/var/cache/apt/archives

# Keep what's downloaded, and give up on a silent server in 15 seconds.
printf '%s\n' 'APT::Keep-Downloaded-Packages "true";' 'Acquire::Retries "2";' \
  'Acquire::http::Timeout "15";' 'Acquire::https::Timeout "15";' | sudo tee /etc/apt/apt.conf.d/99ci-downloads >/dev/null

# capped <seconds> <apt-get arguments…>: three tries, the later ones without
# Azure's server as long as another is listed.
capped() {
  local seconds="$1" try
  shift
  for try in 1 2 3; do
    sudo timeout --kill-after=10 "$seconds" apt-get "$@" && return 0
    echo "Try $try stopped or failed: apt-get $1"
    if grep -v 'azure\.' /etc/apt/apt-mirrors.txt 2>/dev/null | grep -q '^http'; then
      sudo sed -i '/azure\./d' /etc/apt/apt-mirrors.txt
      echo "Using Ubuntu's own server from here on."
    fi
  done
  return 1
}

capped 60 -q update

# Only packages whose checksum is in Ubuntu's current signed list are reused.
good=0; dropped=0
if compgen -G "$saved/*.deb" >/dev/null; then
  current="$(mktemp)"
  apt-cache dumpavail | awk '/^SHA256: /{print $2}' | sort -u > "$current"
  while read -r sum file; do
    if grep -qxF "$sum" "$current"; then
      sudo cp "$file" "$archives/" && good=$((good + 1))
    else
      dropped=$((dropped + 1))
    fi
  done < <(sha256sum "$saved"/*.deb)
fi
echo "Saved packages reused: $good. Outdated or damaged, not used: $dropped."

# The same list the real install uses, then anything the job adds itself.
needed="$(npx playwright install-deps --dry-run $BROWSERS | sed -n 's/^  \([^ ]*\)$/\1/p')"
if [ -n "$needed" ]; then
  capped 120 -q install -y --download-only --no-install-recommends $needed || exit 1
fi
if [ -n "$EXTRA" ]; then
  capped 120 -q install -y --download-only $EXTRA || exit 1
fi
