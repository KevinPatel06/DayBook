#!/usr/bin/env bash
# Builds an IPA from the prebuilt ios/ project (run after `expo prebuild`). Output: dist/DayBook.ipa.
# No Apple account is needed: your sideloading app puts its own signature on it when you install it.
set -euo pipefail
WS=$(ls -d ios/*.xcworkspace | head -1)
SCHEME=$(basename "$WS" .xcworkspace)
# Expo's widget target doesn't ask for an optimized build. Left alone, Xcode builds it the way it does for
# debugging: slower, and split into loose .dylib files that sideloading apps may not sign.
xcodebuild -workspace "$WS" -scheme "$SCHEME" -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath build \
  SWIFT_OPTIMIZATION_LEVEL=-O ENABLE_DEBUG_DYLIB=NO ENABLE_PREVIEWS=NO \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build
rm -rf Payload dist && mkdir -p Payload dist
cp -R "build/Build/Products/Release-iphoneos/$SCHEME.app" Payload/

# DayBook and its widgets share data through an "app group". Sideloading apps only ask Apple for one if the
# app's signature lists it, so leave a placeholder signature that does. From the inside out, as signing needs.
APP="Payload/$SCHEME.app"
WIDGETS="$APP/PlugIns/ExpoWidgetsTarget.appex"
[ -d "$WIDGETS" ] || { echo "The widgets are missing from the app" >&2; exit 1; }
if ls "$WIDGETS"/*.dylib >/dev/null 2>&1; then echo "The widgets were built for debugging" >&2; exit 1; fi
sign() { codesign --force --sign - --timestamp=none --generate-entitlement-der "$@"; }
find "$APP" -depth \( -name '*.framework' -o -name '*.dylib' \) -print0 | while IFS= read -r -d '' lib; do sign "$lib"; done
sign --entitlements ios/ExpoWidgetsTarget/ExpoWidgetsTarget.entitlements "$WIDGETS"
sign --entitlements "ios/$SCHEME/$SCHEME.entitlements" "$APP"
for part in "$WIDGETS" "$APP"; do
  codesign -d --entitlements - --xml "$part" 2>/dev/null | grep -q 'group\.com\.kevinpatel\.daybook' || { echo "No app group in $part" >&2; exit 1; }
done

zip -qry dist/DayBook.ipa Payload
echo "Built dist/DayBook.ipa from scheme $SCHEME"
