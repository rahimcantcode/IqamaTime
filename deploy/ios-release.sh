#!/bin/bash
# Run on a Mac signed in to the enrolled team in Xcode. No key material in CI.
set -euo pipefail
die() { printf '%s\n' "$*" >&2; exit 1; }
[ "$(uname -s)" = Darwin ] || die "Use the Mac with your Apple Developer account in Xcode."
team="${1:-}"
mode="${2:-archive}"
[[ "$team" =~ ^[A-Z0-9]{10}$ ]] || die "Usage: bash deploy/ios-release.sh TEAMID [archive|upload]"
case "$mode" in archive|upload) ;; *) die "Choose archive or upload." ;; esac
for tool in git node npm pod xcodebuild xcrun; do
  command -v "$tool" >/dev/null || die "Missing $tool"
done
sdk=$(xcrun --sdk iphoneos --show-sdk-version)
[ "${sdk%%.*}" -ge 26 ] || die "Select Xcode with the iOS 26 SDK or later."
[ "$(node -p 'Number(process.versions.node.split(".")[0])')" -ge 24 ] || die "Use Node 24 or newer."
cd "$(dirname "$0")/.."
rev=$(git rev-parse --verify HEAD)
work=$(mktemp -d "${TMPDIR:-/tmp}/iqamatime.XXXXXXXX")
printf 'Building committed source %s in %s\n' "$rev" "$work"
git archive "$rev" | tar -x -C "$work"
cd "$work"
export EXPO_NO_TELEMETRY=1 COCOAPODS_DISABLE_STATS=true
npm ci --ignore-scripts --no-audit
cd mobile
npm ci --no-audit
npm run typecheck
npm test
npx --no-install expo prebuild --platform ios --no-install
(cd ios && pod install)
archive="$work/IqamaTime.xcarchive"
xcodebuild -workspace ios/IqamaTime.xcworkspace -scheme IqamaTime \
  -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$archive" -allowProvisioningUpdates DEVELOPMENT_TEAM="$team" \
  CODE_SIGN_STYLE=Automatic COMPILER_INDEX_STORE_ENABLE=NO archive
app="$archive/Products/Applications/IqamaTime.app"
value() { /usr/libexec/PlistBuddy -c "Print :$1" "$app/Info.plist"; }
[ "$(value CFBundleIdentifier)" = "com.iqamatime.dfw" ] || die "Bundle mismatch"
[ "$(value CFBundleShortVersionString)" = "$(node -p 'require("./app.json").expo.version')" ] || die "Version mismatch"
[ "$(value CFBundleVersion)" = "$(node -p 'require("./app.json").expo.ios.buildNumber')" ] || die "Build mismatch"
test -s "$app/main.jsbundle"
plutil -lint "$app/PrivacyInfo.xcprivacy"
codesign --verify --deep --strict "$app"
codesign -dv --verbose=4 "$app" 2>&1 | grep -Fx "TeamIdentifier=$team" || die "Wrong signing team"
printf 'Verified %s\n' "$archive"
if [ "$mode" = archive ]; then
  open "$archive"
  exit 0
fi
# Upload only. App Review submission and release are separate App Store Connect actions.
cat > "$work/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>teamID</key><string>$team</string>
<key>signingStyle</key><string>automatic</string>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>uploadSymbols</key><true/>
</dict></plist>
PLIST
plutil -lint "$work/ExportOptions.plist"
xcodebuild -exportArchive -archivePath "$archive" -allowProvisioningUpdates \
  -exportOptionsPlist "$work/ExportOptions.plist" -exportPath "$work/export"
