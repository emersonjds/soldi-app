#!/usr/bin/env bash
# Captures the store screenshots into docs/store/screenshots/<ios|android>/. Builds and API: docs/store/listing.md § 3.
# Usage: E2E_API_URL=http://localhost:8090 scripts/store-screenshots.sh ios <Soldi.app> | android <app-release.apk>
set -euo pipefail
cd "$(dirname "$0")/.."
platform="${1:?usage: scripts/store-screenshots.sh ios|android <build>}"
build="${2:?usage: scripts/store-screenshots.sh ios|android <build>}"

case "$platform" in
ios)
  # device-check.sh and Maestro act on "the booted simulator": another one booted would receive the flow.
  if xcrun simctl list devices booted | grep -q Booted; then
    echo "FAIL: shut the booted simulator down first" && exit 1
  fi
  # 1320x2868, the App Store's large iPhone display.
  simulator=$(xcrun simctl create "Soldi store shots" "iPhone 17 Pro Max")
  trap 'xcrun simctl shutdown "$simulator" 2>/dev/null || true; xcrun simctl delete "$simulator"' EXIT
  xcrun simctl bootstatus "$simulator" -b >/dev/null
  xcrun simctl ui "$simulator" appearance light
  xcrun simctl status_bar "$simulator" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 \
    --cellularMode active --cellularBars 4 --operatorName "" --batteryState discharging --batteryLevel 100
  xcrun simctl install "$simulator" "$build"
  ;;
android)
  demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
  trap 'demo exit; adb shell wm size reset' EXIT
  adb install -r "$build" >/dev/null
  adb shell cmd uimode night no >/dev/null
  # Google Play asks for 9:16; the emulator's own screen is taller.
  adb shell wm size 1080x1920
  adb shell settings put global sysui_demo_allowed 1
  demo enter
  demo clock -e hhmm 0941
  demo battery -e level 100 -e plugged false
  demo network -e wifi show -e level 4 -e fully true
  demo notifications -e visible false
  ;;
*) echo "usage: scripts/store-screenshots.sh ios|android <build>" && exit 1 ;;
esac

E2E_PLATFORM=$platform E2E_RELEASE=1 E2E_SEED=store bash scripts/device-check.sh store/store

shots=$(dirname "$(find ~/.maestro/tests -name store.png -print0 | xargs -0 ls -t | head -1)")
mkdir -p "docs/store/screenshots/$platform"
for shot in "$shots"/store-*.png; do
  target="docs/store/screenshots/$platform/$(basename "$shot" | sed 's/^store-//')"
  # Both stores refuse an alpha channel.
  ffmpeg -v error -y -i "$shot" -pix_fmt rgb24 "$target"
  echo "$target $(sips -g pixelWidth -g pixelHeight -g hasAlpha "$target" | awk 'NR > 1 { printf "%s ", $2 }')"
done
