#!/usr/bin/env bash
# Run: bash scripts/__tests__/release.test.sh
set -u
scripts="$(cd "$(dirname "$0")/.." && pwd)"
repo="$(mktemp -d)"
trap 'rm -rf "$repo"' EXIT
failures=0

expect() {
  local name="$1" want_status="$2" want_text="$3"
  shift 3
  local output status
  output="$("$@" 2>&1)"
  status=$?
  if { [ "$want_status" = 0 ] && [ "$status" -ne 0 ]; } || { [ "$want_status" != 0 ] && [ "$status" -eq 0 ]; } || [[ "$output" != *"$want_text"* ]]; then
    echo "FAIL $name (status $status): $output"
    failures=$((failures + 1))
  else
    echo "ok   $name"
  fi
}

cd "$repo"
git init -q -b developer
git config user.name test
git config user.email test@example.com
mkdir scripts
cp "$scripts/release.sh" "$scripts/check-release.sh" scripts/
echo '{ "version": "0.2.0" }' >package.json
echo '{ "expo": { "version": "0.2.0" } }' >app.json
printf '# Changelog\n## [0.3.0] - 2026-12-08\n### Added\n- Store builds.\n' >CHANGELOG.md
git add . && git commit -qm init

expect "bad version" 1 "usage" bash scripts/release.sh 0.3
expect "missing changelog entry" 1 "CHANGELOG.md has no ## [0.4.0] entry" bash scripts/release.sh 0.4.0
touch dirty && expect "dirty tree" 1 "working tree not clean" bash scripts/release.sh 0.3.0 && rm dirty
git switch -qc main && expect "not on developer" 1 "run from developer" bash scripts/release.sh 0.3.0 && git switch -q developer
expect "dry run tags" 0 "+ git tag -a v0.3.0" env DRY_RUN=1 bash scripts/release.sh 0.3.0
expect "dry run builds" 0 "+ bunx eas-cli build --profile production --platform all --auto-submit" env DRY_RUN=1 bash scripts/release.sh 0.3.0
expect "dry run leaves no tag" 0 "" test -z "$(git tag)"
expect "dry run leaves the tree clean" 0 "" test -z "$(git status --porcelain)"

[ "$failures" = 0 ] && echo "release.sh: all passed" || { echo "release.sh: $failures failed"; exit 1; }
