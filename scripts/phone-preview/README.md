# IqamaTime phone preview

Open [the iPhone launch page](https://iqamatime-iphone.vercel.app/) in Safari. Install Expo Go from Apple, return to Safari and tap the second button. Only open the project from the expected host. The browser option is a separate React Native Web export. It has no Apple Maps and its check-ins last only until reload. Use test check-ins in either version. They do not migrate to a standalone install.

This is a public, SDK 58 test build. Anyone with the link can access the code and public data. It has no signing credentials, backend secrets or private account session. It does not require a running Metro server. It is separate from the live Next.js site and the public feed. Existing data maintenance and monitoring continue to run without a preview rebuild.

## Refresh the preview

Use Node 24 on Linux or macOS, a clean checkout and a shell without private environment variables. Expo inlines public variables. Run from the repository root.

```sh
npm ci --ignore-scripts
npm ci --prefix mobile
(cd mobile && npm run typecheck && npm test && EXPO_NO_TELEMETRY=1 npx expo export --platform web --output-dir dist/web)
node scripts/phone-preview/build.mjs
```

Publish only the contents of `mobile/dist/phone` as static files on the separate `iqamatime-iphone` project, including its headers configuration and no build command. Never connect the website project to this directory. Run `node scripts/phone-preview/verify.mjs` against that same local output before discarding it. The script compares every file to its deployed bytes, including the launch manifest and icon font. A new build creates a new manifest ID. Keep the previous good deployment for rollback.

Run **iPhone preview** from Actions after publishing. The simulator job tests the public URL independently of the checkout. Review its screenshot for the home screen and current Dallas data. An open Expo Go process alone does not prove a successful launch. The standalone **iPhone app** workflow still tests the compiled native client. On SDK upgrades, confirm the App Store version, simulator download checksum, deployment headers, asset paths and runtime version together.

## Physical iPhone checks

- Open the preview in Safari and Expo Go and compare a known masjid schedule with the live site.
- Deny location, verify manual search still works, then allow it while using the app and check nearby results, Apple Maps and Qibla on a real compass.
- Save a masjid and test check-in, reopen the same preview, verify persistence and clear the test data.
- With today's data already loaded, disconnect and refresh. Check the saved-data label and reconnect. Expo Go itself may require internet to launch.
- Confirm that a Dallas date change clears the previous day's times. TestFlight and App Store signing are separate from this workflow.
