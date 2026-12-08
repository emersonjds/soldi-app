#!/usr/bin/env bash
# Usage: scripts/release.sh <X.Y.Z>
# DRY_RUN=1 prints the bump, commit, tag and build commands instead of running them.
set -euo pipefail
version="${1:-}"
fail() { echo "release: $1" >&2; exit 1; }
run() { if [ "${DRY_RUN:-}" = 1 ]; then echo "+ $*"; else "$@"; fi; }

[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "usage: scripts/release.sh <X.Y.Z>"
cd "$(git rev-parse --show-toplevel)"
[ "$(git rev-parse --abbrev-ref HEAD)" = developer ] || fail "run from developer"
[ -z "$(git status --porcelain)" ] || fail "working tree not clean"
grep -q "^## \[$version\]" CHANGELOG.md || fail "CHANGELOG.md has no ## [$version] entry"
EAS_BUILD_PROFILE=production bash scripts/check-release.sh || fail "production is blocked by mocked screens"

run node -e '
  const fs = require("node:fs");
  const [version] = process.argv.slice(1);
  for (const file of ["package.json", "app.json"]) {
    const source = fs.readFileSync(file, "utf8");
    fs.writeFileSync(file, source.replace(/"version": "[^"]*"/, `"version": "${version}"`));
  }' "$version"
if [ "${DRY_RUN:-}" = 1 ] || ! git diff --quiet -- package.json app.json; then
  run git commit -m "chore(release): v$version" -- package.json app.json
fi
run git tag -a "v$version" -m "v$version"
run bunx eas-cli build --profile production --platform all --auto-submit
