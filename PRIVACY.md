# Privacy Policy

**Little Hanzi Chinese** is a local-first reading app for learning Chinese.
This policy explains what data the app handles and how it is stored. It applies
to the web app (including the installable PWA) and the Android app.

**Last updated:** 20 December 2026

## Summary

- No account, sign-up, or login is required.
- No analytics, advertising, crash reporting, or tracking SDKs are included.
- The developer does not operate a server that receives your articles,
  profile, settings, or reading history.
- Your data is stored on your own device.
- Camera access is optional and is used only while you are scanning a QR code
  or receiving a QR stream.
- Network requests are not made to load remote fonts or images. External links
  open in your browser only when you tap them.

## Data stored on your device

The app saves the following information locally in your browser or app storage:

- **Articles and reading history** — Chinese text, English translations,
  titles, timestamps, bookmarks, likes, archive state, and unread state.
- **Profile information** — your name, occupation, email address, phone number,
  optional country, city, and address, short bio, and profile photo, if you
  choose to add them. Profile photos are resized before storage.
- **Settings** — font choice, text sizes, reading layout, visibility toggles,
  and other display preferences.
- **Backup connection** — if you connect a JSON backup file with the File System
  Access API, the app stores a handle to that file in IndexedDB so it can keep
  the file updated. The backup file itself is written only to the location you
  choose.
- **QR stream progress** — when receiving an animated QR stream, collected
  packets are cached in `sessionStorage` so a page refresh can continue
  decoding. This cache is cleared when the browser session ends.

This data stays on your device unless you choose to export, share, or back it
up. Sharing features use your device's system share sheet or save files to a
location you choose. If you include your profile in a shared article or backup,
the person who receives that file or link will be able to see the profile
information you entered.

## Permissions and device access

- **Camera (optional)** — used only when you start QR scanning or QR stream
  receiving. Camera frames are processed locally on your device to decode QR
  codes. No camera data is uploaded, recorded, or shared by the app. You can
  deny camera permission and still use image-based QR scanning.
- **Files (optional)** — the app reads images you select for QR scanning or a
  profile photo, and reads or writes JSON backup and article files you choose.
  It does not browse your filesystem on its own.
- **Internet permission (Android)** — the Android app uses the Internet
  permission for its local WebView shell and to open external links you tap.
  The app's own content is bundled inside the APK and works offline. The web
  app is served from GitHub Pages, which receives standard web-server request
  information (such as your IP address) when your browser loads it, as with any
  website.

## Third-party links and services

The app includes optional links to external learning resources, the author's
GitHub profile, and related Little Hanzi apps. These open in your browser and
are governed by those sites' own privacy policies. The app does not load
third-party scripts, fonts, ads, or trackers. The host of the web version
(GitHub Pages) and your app store or browser provider may process standard
technical data under their own policies.

## Data retention and deletion

Your data remains on your device until you delete it. You can:

- Delete individual articles or all articles from History.
- Clear your profile from **Profile → Settings → Personal information →
  Clear profile**.
- Disconnect or delete a backup file from **Profile → Settings → Database &
  export**.
- Clear the app's storage in your browser or Android system settings, or
  uninstall the Android app, to remove all locally stored data.

Backup files and exported files that you saved elsewhere are under your
control and are not deleted by the app.

## Children's privacy

The app does not collect personal information and does not knowingly collect
data from children. Any profile details you enter are stored only on your
device.

## Changes to this policy

If this policy changes, the updated version will be published in this
repository with a new "Last updated" date.

## Contact

Questions about privacy can be raised through the project's issue tracker:
<https://github.com/Amaan-Samar/Little_Hanzi_Chinese/issues>.
