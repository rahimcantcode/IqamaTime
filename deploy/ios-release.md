# IqamaTime for iPhone

The App Store record and the signed package must use the same identifier, `com.iqamatime.dfw`. Check existing registrations and builds in the paid team before creating a record. The proposed SKU for a new iOS record is `IQAMATIME-DFW-IOS`. Use English (US), a free download, and the copy in [listing.json](../mobile/store/listing.json). Check name availability and the seller name in App Store Connect.

## Verification

The iPhone app workflow builds a simulator app and checks startup with working Keychain access. On release branches and manual runs it also captures listing images on a clean Pro Max simulator. Review the screenshots before upload. The separate App Store archive job verifies an unsigned physical device build. Neither job has Apple credentials. Do not send the simulator ZIP, Expo Go bundle or unsigned archive to Apple.

## Signing from a Mac

Use an up-to-date clone of the reviewed commit, Xcode 26 or later with the iOS SDK, Node 24, npm and CocoaPods. In Xcode Settings, sign in to the Apple Account that has distribution rights. Check the 10-character team ID in the [Developer account](https://developer.apple.com/account/). Use the paid team for the app.

Run `bash deploy/ios-release.sh TEAMID` using the actual ID. This builds the committed files in a separate temporary folder and opens a signed archive in Xcode. Choose Distribute App and App Store Connect. Alternatively, once the record exists, `bash deploy/ios-release.sh TEAMID upload` builds and uploads directly. Use only one upload path per build number. If the build has already been accepted, increment the iOS build number in mobile/app.json before another upload. The script leaves the archive in the printed folder. Use Xcode Organizer to retain a copy. Keep all Apple signing keys in Xcode or Keychain, outside the repository.

## Review details

Use [App Store Connect](https://appstoreconnect.apple.com/) to check processing and select the accepted build. For account testing, create a unique empty reviewer profile and verify sign-in and sync. Provide credentials only in the private App Review fields, never in listing copy, source control or build logs. If the profile is deleted during testing, replace it before further review.

Check the live [privacy page](https://iqamatime-iphone.vercel.app/privacy.html) and [support page](https://iqamatime-iphone.vercel.app/support.html). Reconcile the privacy answers with the signed version and third-party service practices. Synced usernames and IDs are linked to a profile. Prayer records and masjid preferences may reveal religion. Include sensitive information and review user content and product interaction categories for app functionality. Guest records and on-device compass calculations stay local. A ZIP search uses a third party. Check retention of network logs and lookup data before finalizing disclosures. No advertising or cross-app tracking is intended.

Confirm content rights for event images, the age rating, distribution territories, privacy disclosures and export compliance with the account holder before submission. Select the verified screenshots, include review contact details and submit the version for review. Track approval and storefront availability separately from build processing.
