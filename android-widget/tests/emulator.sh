#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export ANDROID_USER_HOME="$PWD/build/emulator-user"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "$image" >/dev/null
avdmanager create avd --name vf-test --package "$image" --device pixel_5 \
  --path "$ANDROID_AVD_HOME/vf-test.avd" --force
test -f "$ANDROID_AVD_HOME/vf-test.avd/config.ini"
# Keep avdmanager and emulator on the same AVD directory across SDK versions.
printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-35\n' "$ANDROID_AVD_HOME/vf-test.avd" >"$ANDROID_AVD_HOME/vf-test.ini"
emulator -list-avds | grep -F vf-test
emulator -avd vf-test -no-window -no-boot-anim -no-audio -no-snapshot -gpu swiftshader \
  -camera-back none -camera-front none >build/emulator.log 2>&1 &
emulator_pid=$!
trap 'adb emu kill || true' EXIT
deadline=$((SECONDS + 200))
until [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" == 1 ]]; do
  if ! kill -0 "$emulator_pid" 2>/dev/null || ((SECONDS > deadline)); then
    tail -50 build/emulator.log
    exit 1
  fi
  sleep 3
done
adb shell input keyevent 82
adb install build/VendorFlow-Widget.apk
adb install build/smoke/test.apk
for night in no yes; do
  adb shell cmd uimode night "$night"
  sleep 2
  adb shell am instrument -w -e night "$night" app.vendorflow.widget.test/app.vendorflow.widget.Smoke | tee "build/result-$night.txt"
  grep -q 'status=VF_WIDGET_PASSED' "build/result-$night.txt" || { adb logcat -b crash -d | tail -50; exit 1; }
done
adb pull /sdcard/Android/data/app.vendorflow.widget/files/VendorFlow-Themes.png build/VendorFlow-Themes.png
