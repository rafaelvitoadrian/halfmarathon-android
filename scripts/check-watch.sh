#!/usr/bin/env bash
set -euo pipefail
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
pkg=id.tempo.halfmarathon.preview
adb install android/wear/build/outputs/apk/debug/wear-debug.apk
adb shell input keyevent 224
adb shell wm dismiss-keyguard
adb shell am start -W -n "$pkg/id.tempo.watch.WatchActivity"
sleep 6
adb shell pidof "$pkg"
adb shell dumpsys activity activities | grep -F 'id.tempo.watch.WatchActivity'
adb exec-out screencap -p > watch.png
test -s watch.png
