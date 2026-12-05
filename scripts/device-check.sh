#!/usr/bin/env bash
# Runs one Maestro flow on the booted iOS simulator and keeps its screenshot. See docs/e2e.md.
# Usage: scripts/device-check.sh <flow>   (runs .maestro/<flow>.yaml, which ends with `takeScreenshot: <flow>`)
set -uo pipefail
cd "$(dirname "$0")/.."
flow="${1:?usage: scripts/device-check.sh <flow>}"

xcrun simctl list devices booted | grep -q Booted || { echo "FAIL $flow: no booted simulator"; exit 1; }
args=$(bun scripts/e2e-seed.mjs 2>&1) || { echo "FAIL $flow: $args"; exit 1; }

# Maestro has no Face ID command; a flow calls http.get('http://localhost:8099/enroll' or '/match'), which runs on this host.
bun -e '
const notify = (...args) => Bun.spawnSync(["xcrun", "simctl", "spawn", "booted", "notifyutil", ...args]);
Bun.serve({ hostname: "127.0.0.1", port: 8099, fetch(request) {
  const path = new URL(request.url).pathname;
  if (path === "/enroll") {
    notify("-s", "com.apple.BiometricKit.enrollmentChanged", "1");
    notify("-p", "com.apple.BiometricKit.enrollmentChanged");
  }
  if (path === "/match") notify("-p", "com.apple.BiometricKit_Sim.fingerTouch.match");
  return new Response("ok");
} });' &
face_id=$!
trap 'kill $face_id 2>/dev/null' EXIT

# shellcheck disable=SC2086
output=$(maestro test ".maestro/$flow.yaml" $args 2>&1)
if [ $? -ne 0 ]; then
  echo "FAIL $flow: $(grep -m1 -E 'FAILED|Error|Exception' <<<"$output" | sed 's/^[[:space:]]*//')"
  exit 1
fi

# Maestro 2.10 writes takeScreenshot files under ~/.maestro/tests/<run>/<flow name>/takeScreenshot/.
shot=$(find ~/.maestro/tests -name "$flow.png" -print0 | xargs -0 ls -t | head -1)
[ -n "$shot" ] || { echo "FAIL $flow: no $flow.png screenshot"; exit 1; }
mkdir -p .maestro/screenshots
cp "$shot" ".maestro/screenshots/$flow.png"
echo "PASS $flow .maestro/screenshots/$flow.png"
