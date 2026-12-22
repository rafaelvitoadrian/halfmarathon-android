#!/usr/bin/env bash
set -euo pipefail
package=id.tempo.halfmarathon.run
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
adb install previous/base.apk
adb shell am start -W -n "$package/id.tempo.halfmarathon.MainActivity"
adb install -r signed/Tempo-Android-*.apk
adb shell am start -W -n "$package/id.tempo.halfmarathon.MainActivity"
sleep 6
adb shell pidof "$package"
adb shell dumpsys package "$package" | grep -F "versionName=${TAG#v}"
