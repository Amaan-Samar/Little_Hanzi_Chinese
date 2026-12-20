# Android and F-Droid

Little Hanzi Chinese ships as:

- a web app / installable PWA served from `/Little_Hanzi_Chinese/` on GitHub Pages, and
- an Android app built with [Capacitor](https://capacitorjs.com/) 6 that bundles the same Vite app from the site root.

The Android package is `com.amaansamar.littlehanzichinese`, with display name **Little Hanzi Chinese**. The release build is intentionally left unsigned so no private or debug signing key is committed. F-Droid signs its own builds; for local sideloading, sign the unsigned APK with your own key as shown below.

## Requirements

- Node.js 18 or newer and npm
- JDK 17
- Android SDK Platform 34 and Build-Tools 34.0.0
- Gradle 8.2 or newer (the Android project uses Android Gradle Plugin 8.2.1)

## Build locally

From the repository root:

```bash
npm ci
npm run build:android
npx cap sync android
cd android
./gradlew assembleRelease
```

The unsigned APK is written to:

```text
android/app/build/outputs/apk/release/app-release-unsigned.apk
```

`npm run android:sync` combines the web build and Capacitor sync, and `npm run android:apk` also runs `./gradlew assembleRelease`. The web build (`npm run build`) keeps the `/Little_Hanzi_Chinese/` base path and PWA service worker; `npm run build:android` uses `vite build --mode capacitor` with the `/` base and no service worker. The web assets are copied into `android/app/src/main/assets/public` by `cap sync` and are not committed.

The Android project uses `https://localhost` as the Capacitor scheme (`androidScheme: "https"`), disables mixed content and WebView debugging, disables Android cloud backup, and blocks cleartext traffic. It declares the `CAMERA` permission (optional at runtime) for WebView QR scanning and the `INTERNET` permission for the local WebView shell and user-tapped external links.

### Sign an APK for local testing (optional)

Do not commit keystores. Keep them outside the repository, for example in `~/keystores/`.

```bash
keytool -genkeypair -v \
  -keystore ~/keystores/littlehanzi-release.jks \
  -alias littlehanzi \
  -keyalg RSA -keysize 2048 -validity 10000

zipalign -p -f -v 4 \
  android/app/build/outputs/apk/release/app-release-unsigned.apk \
  little-hanzi-chinese-1.0.0-aligned.apk

apksigner sign \
  --ks ~/keystores/littlehanzi-release.jks \
  --ks-key-alias littlehanzi \
  --out little-hanzi-chinese-1.0.0.apk \
  little-hanzi-chinese-1.0.0-aligned.apk

apksigner verify --verbose little-hanzi-chinese-1.0.0.apk
```

Install with `adb install little-hanzi-chinese-1.0.0.apk`.

## Continuous integration

`.github/workflows/android.yml` builds the unsigned release APK on pushes to `main`, version tags (`v*`), pull requests, and manual dispatches. It sets up Node.js 20, Java 17, Android SDK Platform 34, runs `npm ci`, `npm run build:android`, `npx cap sync android`, and `./gradlew assembleRelease`, then uploads the APK as a workflow artifact. No signing secrets are used.

## F-Droid

### Source-only repository layout

F-Droid scans the tagged source tree before building. The repository is set up to pass that scan and build from source:

- `public/vendor/zxing_reader.wasm` is **not committed**. `scripts/sync-zxing-wasm.mjs` copies it from the locked `zxing-wasm@1.1.3` npm dependency during `npm run vendor:sync`, which runs automatically before `dev`, `build`, `build:android`, and `test:qr-stream`. The generated file is ignored by git.
- `node_modules`, `dist`, Capacitor's copied web assets, and `android/capacitor-cordova-android-plugins` are ignored and generated during the F-Droid `build` phase, after scanning.
- F-Droid's scanner removes `android/gradlew`, `gradlew.bat`, and `gradle-wrapper.jar` and uses the build server's system Gradle. The recipe therefore runs `gradle assembleRelease` from `subdir: android`.
- Fonts are self-hosted through `@fontsource/*` packages. No Google Fonts, Google Services, analytics, ads, or proprietary SDKs are included. No remote images or fonts are fetched when the app runs.

### Recipe

The recipe template is in [`fdroid/com.amaansamar.littlehanzichinese.yml`](../fdroid/com.amaansamar.littlehanzichinese.yml). Copy it to `fdroiddata` as `metadata/com.amaansamar.littlehanzichinese.yml` and replace the `commit` value with the release tag or, preferably, the full commit SHA of the tagged release.

Key build details:

- `subdir: android` points Gradle at the Android project.
- `sudo` installs `nodejs` and `npm` on the build server (Node 18+ satisfies Capacitor 6).
- `build` runs after the source scan: `cd .. && npm ci`, `cd .. && npm run build:android`, `cd .. && npx cap sync android`.
- `gradle: - yes` runs the standard `assembleRelease` task. `output: app/build/outputs/apk/release/app-release-unsigned.apk` tells F-Droid where the app module writes the unsigned APK, which F-Droid then signs.
- `AutoUpdateMode: Version` and `UpdateCheckMode: Tags` pick up new `v*` release tags.

### Submitting to F-Droid

1. Make sure the release commit has a `vX.Y.Z` tag and that `fastlane/metadata/android/en-US/` contains the listing texts, icon, screenshots, and `changelogs/<versionCode>.txt`.
2. Fork `https://gitlab.com/fdroid/fdroiddata` and clone your fork.
3. Copy `fdroid/com.amaansamar.littlehanzichinese.yml` to `metadata/com.amaansamar.littlehanzichinese.yml`.
4. Update `Builds` with the new `versionName`, `versionCode`, and `commit` (full SHA of the release tag is recommended), and update `CurrentVersion` / `CurrentVersionCode`.
5. Validate and test-build with `fdroidserver`:

   ```bash
   fdroid lint com.amaansamar.littlehanzichinese
   fdroid build -v -l com.amaansamar.littlehanzichinese
   ```

6. Commit, push your fork, and open a merge request against `fdroiddata`.

## Release checklist

1. Bump the version in both places:
   - `package.json` → `"version"`
   - `android/app/build.gradle` → `versionName` and `versionCode` (increment `versionCode` for every release)
2. Add `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt` (plain text, max 500 characters).
3. Update `fdroid/com.amaansamar.littlehanzichinese.yml` with the new version and version code.
4. Update `README.md` or docs if the build or features changed.
5. Commit, tag with `vX.Y.Z`, and push:

   ```bash
   git tag -a v1.0.0 -m "Little Hanzi Chinese 1.0.0"
   git push origin main --tags
   ```

6. Open or update the `fdroiddata` merge request for the new version. Existing F-Droid listings with `AutoUpdateMode: Version` and `UpdateCheckMode: Tags` can pick up tagged releases automatically once the recipe is merged.
7. For local/Play distribution, download the unsigned APK from the Android workflow artifact, sign it with your own keystore as described above, and verify it with `apksigner verify`.

## Android metadata

Fastlane-compatible metadata lives at `fastlane/metadata/android/en-US/`:

- `title.txt` — app name (20 characters)
- `short_description.txt` — summary (under 80 characters)
- `full_description.txt` — full listing description (under 4000 characters)
- `changelogs/1.txt` — changelog for `versionCode 1`
- `images/icon.png` — 512×512 app icon
- `images/featureGraphic.png` — 1024×500 feature graphic
- `images/phoneScreenshots/1.png` … `6.png` — 1080×1920 screenshots of the current UI

F-Droid reads this directory from the tagged source tree automatically. Keep the changelog file name equal to the Android `versionCode` (for example `changelogs/2.txt` for `versionCode 2`).

## Privacy

See [`PRIVACY.md`](../PRIVACY.md). The app stores data locally, has no accounts or tracking, makes no remote font or image requests, and only uses the camera while scanning a QR code.
