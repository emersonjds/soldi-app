#!/bin/sh
# Usage: scripts/ota.sh <preview|production> "<message>"
# Kept out of package.json: its scripts enter the runtime fingerprint, and so does eas.json.
# An update only reaches binaries whose fingerprint matches; a native change needs scripts/release.sh.
set -eu
case "${1:-}" in
  preview | production) channel=$1 ;;
  *) echo 'usage: scripts/ota.sh <preview|production> "<message>"' >&2; exit 1 ;;
esac
[ -n "${2:-}" ] || { echo 'missing the update message' >&2; exit 1; }
# Without EXPO_NO_DOTENV a local .env (EXPO_PUBLIC_API_URL) would be baked into the published bundle.
EXPO_NO_DOTENV=1 bunx eas-cli@28.5.0 update --channel "$channel" --environment "$channel" --non-interactive --message "$2"
