# Android and F-Droid

Little Hanzi Chinese ships as:

- a web app / installable PWA served from `/Little_Hanzi_Chinese/` on GitHub Pages, and
- an Android app built with [Capacitor](https://capacitorjs.com/) 6 that bundles the same Vite app from the site root.

The Android package is `com.amaansamar.littlehanzichinese`, with display name **Little Hanzi Chinese**. The release build is intentionally left unsigned so no private or debug signing key is committed. F-Droid signs its own builds; for local sideloading, sign the unsigned APK with your own key as shown below.

## Requirements

- Node.js 18 or newer and npm
- JDK 17 or 21 (the release build has been verified with OpenJDK 21 on
  Debian 13, where JDK 17 is no longer packaged; Gradle 8.2.1 and AGP 8.2.1
  work with it)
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

Make sure `ANDROID_HOME` points at your Android SDK (for example
`export ANDROID_HOME="$HOME/android-sdk"`) and `JAVA_HOME` points at your JDK
(OpenJDK 21 is fine on Debian 13). You can also run `npm run android:sync`
followed by `cd android && ./gradlew assembleRelease --no-daemon`. A clean
local release build with OpenJDK 21 produced a ~6.4 MB unsigned APK.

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

F-Droid does not have a developer upload portal like Google Play. You submit a
merge request to the `fdroiddata` metadata repository; F-Droid then builds and
signs the APK from your tagged source. You do not need an F-Droid account, but
you do need a GitLab account.

#### 1. Prepare the release in your repository

1. Make sure the release is committed on `main`.
2. Bump `versionName` and `versionCode` in `android/app/build.gradle` (and
   `package.json`) and add `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt`.
3. Tag the release and push the tag:

   ```bash
   git tag -a v1.0.0 -m "Little Hanzi Chinese 1.0.0"
   git push origin main --tags
   ```

4. Check the listing metadata in `fastlane/metadata/android/en-US/`:
   `title.txt`, `short_description.txt`, `full_description.txt`,
   `changelogs/<versionCode>.txt`, `images/icon.png`, and
   `images/phoneScreenshots/*.png` (F-Droid requires 3–8 phone screenshots).
5. Confirm the repository has no proprietary binaries or trackers. This repo
   keeps `zxing_reader.wasm` out of git and generates it from the locked
   `zxing-wasm` npm package during the build.

#### 2. Create the metadata file in `fdroiddata`

1. Create a GitLab account at <https://gitlab.com> if you do not have one.
2. Fork <https://gitlab.com/fdroid/fdroiddata>.
3. Clone your fork:

   ```bash
   git clone https://gitlab.com/<your-gitlab-username>/fdroiddata.git
   cd fdroiddata
   git checkout -b little-hanzi-chinese
   ```

4. Copy the recipe template into the metadata directory:

   ```bash
   cp /path/to/Little_Hanzi_Chinese/fdroid/com.amaansamar.littlehanzichinese.yml \
      metadata/com.amaansamar.littlehanzichinese.yml
   ```

5. Edit `metadata/com.amaansamar.littlehanzichinese.yml`:
   - Replace `commit: v1.0.0` with the full commit SHA of the release tag for
     reproducibility (optional but preferred):

     ```bash
     git -C /path/to/Little_Hanzi_Chinese rev-parse v1.0.0
     ```

   - Keep `versionName: 1.0.0` and `versionCode: 1` in sync with
     `android/app/build.gradle`.
   - Keep `CurrentVersion` and `CurrentVersionCode` in sync with the same
     release.
   - Keep `subdir: android` and
     `output: app/build/outputs/apk/release/app-release-unsigned.apk`.

#### 3. Test the recipe locally (recommended)

Install `fdroidserver` (for example with `pipx install fdroidserver`, or from
your distribution's `fdroidserver` package) and make sure the Android SDK,
JDK, and Gradle requirements from the top of this document are available.

From the `fdroiddata` checkout:

```bash
fdroid lint com.amaansamar.littlehanzichinese
fdroid build -v -l com.amaansamar.littlehanzichinese
```

`fdroid lint` checks the metadata fields. `fdroid build -v -l` performs a local
build of the recipe. Fix any build or metadata errors before opening the merge
request. If you cannot run `fdroid build` locally, the F-Droid issuebot will
test your merge request automatically and post the log.

#### 4. Open the merge request

1. Commit and push your branch:

   ```bash
   git add metadata/com.amaansamar.littlehanzichinese.yml
   git commit -m "New app: Little Hanzi Chinese"
   git push -u origin little-hanzi-chinese
   ```

2. Open a merge request from your branch to `fdroid/fdroiddata`'s `master`
   branch on GitLab.
3. Use a clear title such as `New app: com.amaansamar.littlehanzichinese` and
   mention in the description:
   - the app name and what it does,
   - that the source is MIT-licensed,
   - the tag you are submitting (`v1.0.0`),
   - that the app is local-only with no tracking, and
   - that the build recipe was tested locally (or note that you need the
     issuebot to test it).
4. Watch the merge request comments. The F-Droid issuebot and reviewers may
   ask for recipe adjustments, such as a different Gradle/Java setup or a
   `scanignore`/`scandelete` entry. Respond or push fixes to your branch; the
   MR updates automatically.
5. Once approved and merged, F-Droid builds the APK from your tagged source,
   signs it with F-Droid's key, and publishes it in the main repository. The
   app then appears in the F-Droid client after the next index update.

#### 5. Publishing future versions

1. Bump `versionName` and `versionCode` in `android/app/build.gradle` and
   `package.json`.
2. Add `fastlane/metadata/android/en-US/changelogs/<newVersionCode>.txt`.
3. Commit, tag `vX.Y.Z`, and push the tag.
4. Because the recipe uses `AutoUpdateMode: Version` and
   `UpdateCheckMode: Tags`, F-Droid can detect the new tag automatically. If
   the listing does not update on its own, open another `fdroiddata` merge
   request updating the `Builds` entry, `CurrentVersion`, and
   `CurrentVersionCode`.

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
