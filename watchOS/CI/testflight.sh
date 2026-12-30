#!/bin/bash
# Works on ephemeral GitHub-hosted macOS runners. Never print or cache signing material.
set -euo pipefail
umask 077
: "${ASC_KEY_ID:?}" "${ASC_ISSUER_ID:?}" "${ASC_KEY_P8_BASE64:?}" "${APPLE_DISTRIBUTION_P12_BASE64:?}"
: "${APPLE_DISTRIBUTION_PASSWORD:?}" "${IOS_PROFILE_BASE64:?}" "${WATCH_PROFILE_BASE64:?}"
dir=$(mktemp -d "$RUNNER_TEMP/tempo-release.XXXXXX")
keychain="$dir/tempo.keychain-db"
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
cleanup() {
  security delete-keychain "$keychain" >/dev/null 2>&1 || true
  for kind in ios watch; do
    if [[ -f "$dir/$kind.uuid" ]]; then rm -f "$profiles/$(cat "$dir/$kind.uuid").mobileprovision"; fi
  done
  rm -rf "$dir"
}
trap cleanup EXIT
mkdir -p "$profiles"
printf %s "$APPLE_DISTRIBUTION_P12_BASE64" | base64 -D > "$dir/distribution.p12"
printf %s "$IOS_PROFILE_BASE64" | base64 -D > "$dir/ios.mobileprovision"
printf %s "$WATCH_PROFILE_BASE64" | base64 -D > "$dir/watch.mobileprovision"
for kind in ios watch; do
  security cms -D -i "$dir/$kind.mobileprovision" > "$dir/$kind.plist"
done
python3 CI/signing.py "$dir"
for kind in ios watch; do
  cp "$dir/$kind.mobileprovision" "$profiles/$(cat "$dir/$kind.uuid").mobileprovision"
done
password=$(openssl rand -hex 24)
security create-keychain -p "$password" "$keychain"
security set-keychain-settings -lut 3600 "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$dir/distribution.p12" -k "$keychain" -P "$APPLE_DISTRIBUTION_PASSWORD" -T /usr/bin/codesign -T /usr/bin/security
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain"
unset APPLE_DISTRIBUTION_P12_BASE64 APPLE_DISTRIBUTION_PASSWORD IOS_PROFILE_BASE64 WATCH_PROFILE_BASE64 ASC_KEY_P8_BASE64 ASC_KEY_ID ASC_ISSUER_ID
number=$(date -u +%y%m%d%H%M)
xcodebuild -quiet -project TempoWatch.xcodeproj -scheme Tempo -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$dir/Tempo.xcarchive" \
  CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="Apple Distribution" DEVELOPMENT_TEAM="$(cat "$dir/team")" \
  TEMPO_IOS_PROFILE="$(cat "$dir/ios.uuid")" TEMPO_WATCH_PROFILE="$(cat "$dir/watch.uuid")" \
  CURRENT_PROJECT_VERSION="$number" archive
xcodebuild -quiet -exportArchive -archivePath "$dir/Tempo.xcarchive" \
  -exportPath "$dir/out" -exportOptionsPlist "$dir/ExportOptions.plist"
test -s "$dir/out/Tempo.ipa"
export FASTLANE_SKIP_UPDATE_CHECK=1 FASTLANE_OPT_OUT=1 FASTLANE_DISABLE_COLORS=1
fastlane pilot upload --api_key_path "$dir/api.json" --ipa "$dir/out/Tempo.ipa" \
  --app_identifier id.tempo.halfmarathon --skip_submission true --skip_waiting_for_build_processing false
echo "Tempo build $number diterima dan selesai diproses di App Store Connect." >> "$GITHUB_STEP_SUMMARY"
