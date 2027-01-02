#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
sdkmanager "emulator" "system-images;android-35;google_apis;x86_64"
echo no | avdmanager create avd -n care -k "system-images;android-35;google_apis;x86_64" --force
emulator -avd care -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot -cores 2 >/tmp/emulator.log 2>&1 &
emulator_pid=$!
cleanup() {
  tail -15 /tmp/emulator.log || true
  adb logcat -d -s StresscareAlarm AndroidRuntime chromium | tail -55 || true
  adb emu kill || kill "$emulator_pid" || true
}
trap cleanup EXIT
timeout 150 adb wait-for-device
for i in {1..90}; do
  [[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" == 1 ]] && break
  sleep 2
done
adb shell input keyevent 82
adb install -g android/app/build/outputs/apk/debug/app-debug.apk
adb install android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
app=app.stresscare.mobile.debug
adb shell appops set "$app" SCHEDULE_EXACT_ALARM allow
adb shell am instrument -w "$app.test/app.stresscare.mobile.DeviceCheck" | tee /tmp/check.log
grep RESET_ARMED /tmp/check.log
adb shell input keyevent 3
adb shell input keyevent 223
adb shell dumpsys battery unplug
adb shell dumpsys deviceidle force-idle
adb shell am kill "$app"
sleep 3
adb shell dumpsys power | grep 'mWakefulness='
adb shell dumpsys alarm | grep -F "$app" | head -12 || true
if adb shell pidof "$app" >/dev/null; then echo "Process still alive"; exit 1; fi
echo "App process gone. Waiting for Android to wake the receiver."
for i in {1..45}; do
  if adb logcat -d -s StresscareAlarm | grep -q 'Playback active: true'; then
    adb shell dumpsys power | grep 'mWakefulness='
    echo "Native alarm playback started after process death."
    exit 0
  fi
  sleep 2
done
exit 1
