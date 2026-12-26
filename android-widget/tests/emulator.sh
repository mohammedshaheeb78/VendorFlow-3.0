#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "$image" >/dev/null
echo no | avdmanager create avd --name vf-test --package "$image" --force
emulator -avd vf-test -no-window -no-boot-anim -noaudio -no-snapshot -gpu swiftshader_indirect \
  -no-metrics >build/emulator.log 2>&1 &
trap 'adb emu kill || true' EXIT
timeout 170 bash -c 'until [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" == 1 ]]; do sleep 3; done' \
  || { tail -50 build/emulator.log; exit 1; }
adb shell input keyevent 82
adb install build/VendorFlow-Widget.apk
adb install build/smoke/test.apk
adb shell am instrument -w app.vendorflow.widget.test/app.vendorflow.widget.Smoke | tee build/result.txt
grep -q 'status=VF_WIDGET_PASSED' build/result.txt || { adb logcat -b crash -d | tail -50; exit 1; }
