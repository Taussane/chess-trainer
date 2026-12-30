# Android app (Google Play)

A Trusted Web Activity: the app opens https://chessstrategy.org full screen (made with Bubblewrap, `twa-manifest.json`).
Package `org.chessstrategy.app`. The site proves it owns the app with `/.well-known/assetlinks.json` (the signing
keys' SHA-256 fingerprints: the upload key, and Play's app signing key from Play Console > App integrity).

Build (Android SDK 36, JDK 17+): `sdk.dir=…` in `local.properties`, then `./gradlew bundleRelease`, and sign
`app/build/outputs/bundle/release/app-release.aab` with the upload key (`jarsigner … upload`), which is never in
this repository. Each Play upload needs a higher `versionCode` (`app/build.gradle`, `twa-manifest.json`).
Changes from Bubblewrap's template: Maven Central at repo1.maven.org instead of jcenter; minSdk 24 (androidbrowserhelper).

The app starts on `/?app=android`: `IN_PLAY` in `app/index.html` hides donations there (Google Play refuses links to other
payments; `tests/play_app.js`). Metrics › Came from counts its visits as "Android app". A site update needs no new release.
Store pictures: `node android/store-shots.js` (phone in 5 languages, tablet, banner).

## Releasing on Google Play

App `org.chessstrategy.app`, on the Sunset Bits developer account. Version 1 (1.0.0) is on the internal test since
29 Dec 2026, and was sent to Google's review the same day for the open beta: the early access track "Open beta"
(Play Console > Test and release > Early access), all countries, open invites, no limit. The older Open testing track only
takes countries that already have a production release. Next is production, which moves the beta's users over.

- **Store page:** `android/play/metadata/android/LANGUAGE/` (fastlane's layout: texts, banner, screenshots; icon and tablet
  in en-US). The texts are also saved as a draft in the Play Console. Change them here, then send them.
- **Sending it** (Google Play Developer API, or `fastlane supply`): needs a service account allowed on this app (Play
  Console > Users and permissions). Its JSON key and the upload key stay out of this repository, which is public.
- **AI label:** saving the store page asks which pictures were made with AI. The five banners are declared (Guillaume's
  choice, 29 Dec 2026); the icon and the screenshots, real captures, aren't. Texts can't be labelled there.
- **A new version** is only needed when `android/` changes: raise `versionCode` in `app/build.gradle` and
  `twa-manifest.json`, build, sign with the upload key, send.
- **Signing keys:** Google signs with more than one key, all listed in `.well-known/assetlinks.json`. If a phone shows an
  address bar, a fingerprint is missing there (Play Console > App signing).

Once the app is public (production), the website gets a button to it on Google Play (Guillaume's request, 29 Dec 2026): on
Android and on computers, not on iPhones or iPads, never inside the app (`IN_PLAY`). It's on the beta since 30 Dec 2026
(`playBadge` in `app/index.html`, Google's own badge in `vendor/google-play/`): take out its `BETA` check then.
