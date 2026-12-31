#!/bin/bash
# Install only into one already booted simulator pair. No device is erased or unpaired.
set -euo pipefail
cd "$(dirname "$0")"
app="$PWD/Tempo.app"
watch="$app/Watch/TempoWatch.app"
if [[ ! -f "$app/Tempo" || ! -f "$watch/TempoWatch" ]]; then
  echo "Ekstrak paket dan letakkan skrip ini di samping Tempo.app." >&2
  exit 1
fi
codesign --verify --deep --strict "$app"
phoneID=$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")
watchID=$(plutil -extract CFBundleIdentifier raw "$watch/Info.plist")
[[ "$phoneID" == id.tempo.halfmarathon && "$watchID" == "$phoneID.watchkitapp" ]] || exit 1
devices=$(xcrun simctl list pairs | python3 -c '
import re,sys
pairs = []
current = {}
active = False
for line in sys.stdin:
    if re.match(r"^[0-9a-fA-F-]{36} ", line):
        active = "(active, connected)" in line
        current = {}
    item = re.match(r"\s*(Phone|Watch): .*\(([A-Fa-f0-9-]{36})\) \(Booted\)", line)
    if active and item:
        current[item[1]] = item[2]
        if len(current)==2: pairs.append((current["Phone"], current["Watch"]))
if len(pairs)!=1: sys.exit("Nyalakan tepat satu pasangan simulator iPhone dan Apple Watch di Xcode.")
print(*pairs[0])')
read -r phoneUDID watchUDID <<< "$devices"
echo "Memasang Tempo pada simulator $phoneUDID dan $watchUDID"
xcrun simctl install "$phoneUDID" "$app"
xcrun simctl install "$watchUDID" "$watch"
# Refresh the iPhone registration after the Watch installation, as in CI.
xcrun simctl install "$phoneUDID" "$app"
xcrun simctl launch "$phoneUDID" "$phoneID"
xcrun simctl launch "$watchUDID" "$watchID"
echo "Kedua aplikasi sudah dibuka. Periksa status di Pengaturan pada iPhone."
