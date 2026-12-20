# Little Hanzi Chinese

Little Hanzi is a reading-first app for learning Chinese. Instead of drilling flashcards, you paste real Chinese text (with an optional English translation) and read it with pinyin beside every character, translations woven into each paragraph, and tools to bookmark, like, save, and share what you read.

I built it for myself because I couldn't find an open-source reading tool that worked the way I wanted. It's public so anyone with the same problem can use it too.

**Live app:** [Little Hanzi Chinese](https://amaan-samar.github.io/Little_Hanzi_Chinese/)

![LittleHanzi Demo](public/assests/Home_page_with_article_loaded.png)

## What it does

Paste Chinese text and its English translation, then read them together with pinyin pronunciation guides. Articles are saved on your device, organised into history tabs, and can be shared as a QR code, a link, or a JSON file. The whole app installs as a PWA and works offline, and the same app is packaged as an Android app built with Capacitor.

Everything is stored locally on your device. There are no accounts, no servers, and no tracking. See [`PRIVACY.md`](PRIVACY.md) for the full privacy policy.

## Features

### Reading and display

- **Paragraph-by-paragraph comparison** — Chinese and English are aligned block by block, so you always see the translation for the paragraph you're reading.
- **Pinyin for every character** — powered by `pinyin-pro`, shown beside each Chinese character.
- **Interleaved mode** — alternate Chinese and English line by line inside a paragraph (or pair the vertical columns), or keep the languages in separate blocks. Works the same in horizontal and vertical reading, including after switching between them.
- **Vertical reading** — optional traditional columns read top-to-bottom and right-to-left. Paragraphs become outlined boxes in one horizontal strip, Chinese characters stay upright, and every Hanzi keeps its pinyin on the right.
- **Bullet-aware paragraphs** — bullet and numbered list items are split into their own containers instead of being merged into one paragraph.
- **Flexible display order** — English → Chinese or Chinese → English.
- **Independent visibility toggles** — show or hide pinyin, Chinese, and English separately.
- **Simplified English mode** — optionally remove “the”, “a”, and “an” and collapse doubled letters (“letter” → “leter”, “successful” → “sucesful”) in the English translation while reading. English is displayed in lowercase, article removal is off by default, doubled-letter collapsing is on by default, both have independent Settings toggles, and the saved article and shared file keep the original wording.
- **Reverse spelling** — an independent Settings toggle writes English words and pinyin right-to-left (“learning” → “gninrael”, “xué” → “éux”) in both horizontal and vertical reading. Chinese characters are unchanged, and the saved article keeps its normal spelling.
- **Word counts** — every paragraph shows its Chinese character count and English word count, the top bar totals the whole article, and History cards show each article's counts.
- **Separate text sizes** — adjust Chinese, pinyin, and English sizes independently, with a live preview in Settings.
- **Seven Chinese fonts** — Noto Sans SC, Noto Serif SC, Inter, Roboto, Poppins, ZCOOL KuaiLe, and Ma Shan Zheng. Latin fonts are self-hosted with `@fontsource` and CJK fonts use system fallbacks, so the app makes no remote font requests and stays fully offline.
- **Responsive layout** — designed for phones, tablets, and desktop, with a bottom navigation bar on every screen. On phones the editor tucks away while reading so the article stays centred, a tray icon brings it back, and the bottom-nav labels are hidden so only the icons show (each button keeps an accessible label and title).

### Reading tools

- **Multi-article workspace tabs** — open several articles side by side and switch between them without losing your place.
- **Bookmarks** — double-click (or double-tap) a paragraph, or use its menu, to mark where you stopped. Opening that article from History, or accepting the resume prompt, jumps straight back to the bookmarked paragraph.
- **Resume banner** — on launch, the app offers to continue the article you left mid-read at your bookmarked paragraph.
- **Likes** — heart a paragraph you enjoyed; Liked articles are ranked by how many paragraphs you liked.
- **Paragraph actions** — bookmark, like, edit the paragraph in the source editor, or copy it from the `⋮` menu.
- **Edit in a popup** — open the Chinese or English text in a full editor modal for longer edits.
- **Paste and clear** — one-tap paste from the clipboard and clear either field.
- **Drag and drop** — drop a Little Hanzi `.json` or `.txt` bundle onto the app to import it.
- **Loading screen** — a branded spinner shows while restoring your last article or opening one from History, so the app never sits on a blank screen.
- **Toasts** — clear confirmation for saves, shares, imports, deletes, and errors.

### History and organisation

- **Instant autosave** — every edit is saved immediately, and the active tab is flushed when you switch tabs, hide the page, or close it.
- **History tabs** — Reading (bookmarked, unfinished), Unread, Liked, Shared, All, and Archived. Empty categories are hidden automatically.
- **Read and unread states** — imported articles start unread, with an unread dot on the card.
- **Archive** — move finished or old articles out of the main list without deleting them.
- **Delete one or all** — with confirmation dialogs.
- **300-article capacity** — oldest read, unliked, unarchived articles are pruned automatically if browser storage fills up.
- **Article cards** — title, date, Chinese preview, unread state, shared-by attribution, and quick share/archive/delete actions.

### Sharing

- **QR code sharing** — one QR carries the full article (Chinese + English), with a downloadable PNG.
- **Share link** — a compressed URL payload that opens the article directly in the app.
- **Native file sharing** — “Share file” saves a timestamped, importable `.txt` copy and opens your device's share menu so you can send it through any app (Android's share sheet rejects `.json` but accepts `.txt`). The modal shows the saved location and filename, and the copy stays in Downloads if sharing is cancelled or unsupported.
- **JSON file export** — download a timestamped `.json` article file directly, without opening the share menu; filenames include the date and time so repeat downloads never collide.
- **Incoming shares** — open a shared link or scan a QR code to import the article, with duplicate-merge handling.
- **Shared-by attribution** — your profile name is attached to what you share.
- **Bilingual payloads** — one code carries both languages; if an article is too large to encode, the app tells you and offers the JSON file instead.
- **QR stream sharing** — for larger articles, open **Share → Stream with animated QR**. The article is gzip-compressed, split into 200–600 byte source blocks, and emitted as an endless LT-style fountain stream of XOR packets. Each frame is a self-describing V20–V30 QR code (byte mode, M/Q error correction, white quiet zone) carrying a session ID, sequence number, compressed length, block count, block size, and CRC32. Playback runs at an adjustable 10–30 FPS with a full-screen option, and starts/stops without any network or pairing.
- **Loss-tolerant receiver** — open **Scan → Receive QR stream** on the other device and point its rear camera at the sender. The receiver accepts packets in any order, ignores duplicates automatically, discards frames from other sessions, shows live progress (`X packets collected, Y%`), and reconstructs from roughly 1.2–1.5× the source block count — comfortably surviving 30% missing frames. Collected packets are cached in `sessionStorage`, so refreshing the page rebuilds the decoder from saved packets without breaking reconstruction. An image upload fallback works on devices without a camera.
- **Realistic stream estimates** — the sender shows the actual compressed size and configurable est. ideal/typical transfer time and throughput based on the chosen block size, symbols per QR, and FPS.

### QR scanner

- **Camera scanning** — point your camera at a Little Hanzi QR code.
- **Image import** — choose a screenshot or image of a QR code instead.
- **Smart parsing** — accepts full app URLs, raw `share=` payloads, and JSON bundles, so QR codes can carry articles or library backups.
- **QR stream receiver** — scans continuous animated stream frames at camera frame rate, with a live progress bar, automatic reconstruction and article display, copy/save to History, and refresh-safe progress.

### QR stream architecture

| Stage | Sender | Receiver |
| --- | --- | --- |
| Text | Article envelope (Chinese, English, metadata) | Parsed envelope shown as article/text |
| Compression | gzip via `pako` | gunzip via `pako` |
| Coding | LT-style sparse XOR fountain encoder | Incremental GF(2) Gaussian-elimination decoder |
| Framing | `LH` magic, version, flags, session ID, total length, K, block size, packet count, `(seq, payload)` packets, CRC32 | Validates magic, version, CRC32, and session; drops duplicates/foreign frames |
| Transport | Animated QR canvas loop at 10–30 FPS | `QrcodeStream` rear camera scan + local `zxing_reader.wasm` (copied from the locked `zxing-wasm` npm dependency at build time for offline use) |

The shared codec lives in `src/utils/qrStreamCodec.js`, QR rendering helpers in `src/utils/qrStreamRender.js`, and the article envelope in `src/utils/streamPayload.js`.

### Backup and data

- **Automatic database backup** — connect a JSON file on disk with the File System Access API and the app keeps it updated in the background. The file survives clearing browser data.
- **Reconnect and disconnect** — re-grant permission or stop automatic backups at any time.
- **Download backup** — export your full library and profile as a dated JSON file.
- **Import backup** — restore or merge a backup file into the current library.
- **Export share library** — create a JSON bundle of your articles for sharing outside the app.
- **Profile included in backups** — restoring a backup on another device brings your name, details, and photo with it.
- **Quota-aware storage** — graceful pruning instead of a silent failure when localStorage is full.

### Profile

- **View-only profile card** — the Profile tab shows a compact name card with your photo or initials, name, occupation, optional location, contact details, and About bio. Empty fields stay hidden; editing is kept out of the main page.
- **Settings entry** — a Settings button at the top of Profile opens a dedicated settings hub with its own subpages.
- **Personal information** — edit your name, occupation, email, phone, optional location (country, city, address), and profile photo; clear the profile or scan a QR code from here.
- **About you** — edit the short bio shown on your profile and with shared articles.
- **Fonts and reading/layout settings** — each opens its own settings subpage for fonts, text sizes, visible languages, display order, vertical reading, interleaving, and spelling options.
- **Database and export** — connect a JSON backup file, reconnect or disconnect it, download a backup, import a shared file, or share your library.
- **Profile photo** — upload an image; it is automatically resized and centre-cropped to keep backups small.
- **Full photo viewer** — click the avatar to view the photo full-screen.
- **Bottom-nav avatar** — your photo replaces the generic Profile icon in the navigation bar.
- **Auto-saved instantly** — profile and settings edits are saved immediately, so closing the tab never loses changes.
- **Share identity** — your profile name is used as the default “shared by” name.

### App, PWA, and Android

- **Installable** — add to your home screen on Android, iOS, and desktop as a PWA, or install the Android app.
- **Offline support** — a service worker precaches the app shell on the web, and the Android app bundles all assets in the APK. Self-hosted fonts and locally generated ZXing WASM keep both versions offline.
- **Auto-updates** — the web service worker updates in the background on new deployments.
- **Home-only header** — the Home tab has article actions (new tab, share, scan, info); History and Profile stay clean.
- **Bottom navigation** — Home, History, and Profile; on phones only the icons are shown, with accessible labels retained.
- **Info panel** — app explanation, reading tips, learning resources, and links to other projects.
- **Android app** — Capacitor wrapper around the same app, app ID `com.amaansamar.littlehanzichinese`, built unsigned for F-Droid. See [`docs/FDROID.md`](docs/FDROID.md) for build and F-Droid instructions.

## Demo content

The `/data` folder contains sample articles:

- `cn.txt` — Chinese text samples
- `en.txt` — English translations

Paste them into the app to see how it works.

## Setup

```bash
# Clone the repo
git clone https://github.com/Amaan-Samar/Little_Hanzi_Chinese.git
cd Little_Hanzi_Chinese

# Install dependencies
npm ci

# Run locally
npm run dev

# Build for production (web / PWA)
npm run build

# Preview the production build
npm run preview

# Run the QR stream codec tests (compression, 30% frame loss, QR round trip)
npm run test:qr-stream
```

`public/vendor/zxing_reader.wasm` is not committed. `scripts/sync-zxing-wasm.mjs` copies it from the locked `zxing-wasm` dependency into `public/vendor/` before every dev, build, and test run; `npm run vendor:sync` runs the copy on its own.

The web app is built for the GitHub Pages subpath `/Little_Hanzi_Chinese/`. Pushing to `main` triggers the workflow in `.github/workflows/deploy.yml`, which builds `dist` and deploys it to the `gh-pages` branch.

## Android

The Android app uses Capacitor 6 and the same Vue app. It needs Node.js 18+, JDK 17, and Android SDK Platform 34 / Build-Tools 34.0.0.

```bash
# Build web assets for Android (root base, no service worker)
npm run build:android

# Build and copy assets into the Android project
npm run android:sync

# Build an unsigned release APK
npm run android:apk
```

The unsigned APK is written to `android/app/build/outputs/apk/release/app-release-unsigned.apk`. Sign it with your own keystore for local installation; never commit keystores. The GitHub Actions workflow in `.github/workflows/android.yml` builds the unsigned APK on pushes, tags, and pull requests and uploads it as an artifact.

F-Droid metadata lives in `fastlane/metadata/android/en-US/`, and the build recipe template is in `fdroid/com.amaansamar.littlehanzichinese.yml`. See [`docs/FDROID.md`](docs/FDROID.md) for local build and signing steps, the release checklist, and F-Droid submission instructions.

## Tech stack

- **Vue 3** — UI and reactivity
- **Vite** — dev server and production build
- **vite-plugin-pwa** — manifest, service worker, offline caching for the web build
- **Capacitor 6** — Android app wrapper
- **pinyin-pro** — Chinese romanization
- **lucide-vue-next** — icons
- **jsQR** — QR scanning for single still-image/article codes
- **vue-qrcode-reader + zxing-wasm** — continuous camera QR stream scanning, offline
- **qrcode** — QR generation and animated stream frame rendering
- **pako** — gzip compression for QR stream payloads
- **lz-string** — compressed share links
- **@fontsource/inter, @fontsource/poppins, @fontsource/roboto** — self-hosted Latin fonts

## Browser notes

- Automatic file backups need the File System Access API and currently work best in Chromium-based desktop browsers. Everywhere else, JSON download and import still work.
- Camera scanning needs HTTPS or `localhost` and camera permission. Image-based scanning works without a camera.
- Data lives in `localStorage` and IndexedDB on your device. Clearing site data removes your library unless you have a backup file connected.

## License

MIT. See [`LICENSE`](LICENSE) and [`PRIVACY.md`](PRIVACY.md).
