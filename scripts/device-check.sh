#!/usr/bin/env bash
# Runs one Maestro flow on the booted iOS simulator or Android emulator and keeps its screenshot. See docs/e2e.md.
# Usage: scripts/device-check.sh <flow>   (runs .maestro/<flow>.yaml, which ends with `takeScreenshot: <flow>`,
# or its last part for a flow in a folder)
set -uo pipefail
cd "$(dirname "$0")/.."
flow="${1:?usage: scripts/device-check.sh <flow>}"
name=$(basename "$flow")
api_url="${E2E_API_URL:-http://localhost:8080}"

# Taps the first on-screen node whose text matches the regex $1 (Android Settings has no Maestro flow of ours).
tap_text() {
  local bounds
  bounds=$(adb shell uiautomator dump /sdcard/ui.xml >/dev/null && adb shell cat /sdcard/ui.xml | tr '>' '\n' |
    grep -E "text=\"($1)\"" | head -1 | grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -n "$bounds" ] || return 1
  set -- $bounds
  adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2))
}

# One fingerprint per emulator: PIN 1111, then the Settings enrollment screens.
enroll_fingerprint() {
  adb shell dumpsys fingerprint | grep -q '"count":[1-9]' && return 0
  adb shell locksettings set-pin 1111 >/dev/null
  adb shell am start -a android.settings.FINGERPRINT_ENROLL >/dev/null && sleep 3
  adb shell input text 1111 && adb shell input keyevent 66 && sleep 3
  while tap_text 'MORE|More'; do sleep 1; done
  tap_text 'I AGREE|I agree' && sleep 3
  for _ in $(seq 1 15); do adb -e emu finger touch 1 >/dev/null; sleep 1; adb -e emu finger remove 1 >/dev/null; sleep 1; done
  tap_text 'DONE|Done'
  adb shell input keyevent 3
  adb shell dumpsys fingerprint | grep -q '"count":[1-9]'
}

if [ "${E2E_PLATFORM:-}" != ios ] && adb devices 2>/dev/null | grep -qE '^emulator-[0-9]+[[:space:]]+device$'; then
  platform=android
  # The debug build calls localhost:8080 (API) and :8081 (Metro); reverse them onto the host.
  adb reverse "tcp:${api_url##*:}" "tcp:${api_url##*:}" >/dev/null && adb reverse tcp:8081 tcp:8081 >/dev/null
  enroll_fingerprint || { echo "FAIL $flow: fingerprint enrollment"; exit 1; }
  # A cold boot stops at the PIN lock screen, which Maestro cannot see past.
  if adb shell dumpsys window | grep -q 'KeyguardShowing=true'; then
    adb shell input keyevent 224 && adb shell input keyevent 82 && adb shell input swipe 540 1800 540 600 200
    adb shell input text 1111 && adb shell input keyevent 66 && sleep 2
  fi
else
  platform=ios
  xcrun simctl list devices booted | grep -q Booted || { echo "FAIL $flow: no booted simulator or emulator"; exit 1; }
fi
args=$(bun scripts/e2e-seed.mjs 2>&1) || { echo "FAIL $flow: $args"; exit 1; }

# Maestro has no biometrics command; a flow calls http.get('http://localhost:8099/enroll' or '/match'), which runs on this host.
PLATFORM=$platform bun -e '
const run = (...command) => Bun.spawnSync(command);
const notify = (...args) => run("xcrun", "simctl", "spawn", "booted", "notifyutil", ...args);
const android = process.env.PLATFORM === "android";
Bun.serve({ hostname: "127.0.0.1", port: 8099, fetch(request) {
  const path = new URL(request.url).pathname;
  if (android && (path === "/enroll" || path === "/match")) {
    run("adb", "-e", "emu", "finger", "touch", "1");
    run("adb", "-e", "emu", "finger", "remove", "1");
  } else if (path === "/enroll") {
    notify("-s", "com.apple.BiometricKit.enrollmentChanged", "1");
    notify("-p", "com.apple.BiometricKit.enrollmentChanged");
  } else if (path === "/match") notify("-p", "com.apple.BiometricKit_Sim.fingerTouch.match");
  return new Response("ok");
} });' &
face_id=$!
trap 'kill $face_id 2>/dev/null' EXIT

# shellcheck disable=SC2086
output=$(maestro -p "$platform" test ".maestro/$flow.yaml" $args 2>&1)
if [ $? -ne 0 ]; then
  echo "FAIL $flow: $({ grep -m1 -E 'FAILED|Error|Exception' <<<"$output" || tail -1 <<<"$output"; } | sed 's/^[[:space:]]*//')"
  exit 1
fi

# Maestro 2.10 writes takeScreenshot files under ~/.maestro/tests/<run>/<flow name>/takeScreenshot/.
shot=$(find ~/.maestro/tests -name "$name.png" -print0 | xargs -0 ls -t | head -1)
[ -n "$shot" ] || { echo "FAIL $flow: no $name.png screenshot"; exit 1; }
mkdir -p ".maestro/screenshots/$platform"
cp "$shot" ".maestro/screenshots/$platform/$name.png"
echo "PASS $flow .maestro/screenshots/$platform/$name.png"
