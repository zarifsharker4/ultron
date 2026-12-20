# Ultron

One private AI assistant for Android, iOS, Windows and Linux.
Dark, tense, machine-like UI. No account, no sign-in, no tracking.
API keys and local AI models stay on your device.

- Web build (free to open, no sign-in): https://ultron-g9ekwu.freebuff.site
- Android APK (built by GitHub Actions, uploaded to the `apk-latest` release): https://github.com/zarifsharker4/ultron/releases/download/apk-latest/Ultron-debug.apk
- Other builds (unsigned iOS archive, Windows installer, Linux AppImage + deb): https://github.com/zarifsharker4/ultron/releases/tag/build-latest
- Screenshots: [docs/screenshots.md](docs/screenshots.md)

## What it does

- **Chat**: real streaming replies (OpenAI-compatible, Anthropic and Gemini SSE), safe Markdown rendering (bold, italic, code blocks, lists, quotes, links), history with search, rename and delete, Retry, copy reply, tools and slash commands (`/help`, `/time`, `/calc 2+2`, `/rename Ultron to Nova`, `/clear`, `/export`).
- **Chat backup**: export all chats to a JSON file and import it back on any device. Keys are never exported.
- **API Center**: add many keys, auto-detect the provider from the key shape (no provider picker), pick a model per key, test, enable/disable, remove. Keys are encrypted at rest: Android Keystore AES-256-GCM (hardware-backed where available), WebCrypto AES-GCM fallback elsewhere.
- **Local Brain**: built-in GGUF catalog with free Hugging Face links (SHA-256 pinned). Download inside the app with progress, cancel and resume (keeps the `.part` file and asks the server for the rest with HTTP Range), storage use and free space, then load and run on the device. Native llama.cpp on Android (baseline armv8-a arm64-v8a + armeabi-v7a, downloads straight from Hugging Face and verifies SHA-256). llama.cpp WebAssembly (wllama main + compat builds bundled, no CDN) on web and desktop, with SHA-256 verification in the browser (incremental hash over the stored file; a mismatch deletes the file). In a browser, the download goes through the app's stateless catalog-only relay (`/dl/<modelId>` in `worker/index.js`); Android does not use the relay.
- **Rename**: type `rename Ultron to Nova` in chat, or use the Rename screen. Every label comes from one strings map.
- **Settings**: avatar slot, storage use, security notes, **App lock (optional PIN)**, **Updates** (shows current version, reads the latest GitHub release and opens the APK link), Wipe all data.
- **Two layouts**: phone (top bar + bottom tabs) and desktop (sidebar + wider panes + keyboard shortcuts).
- **UI style**: hard 1px outlines, sharp corners, monospace technical type, scanlines, red accents only where they mean something. No soft gradients, no rounded blobs, no emoji.

## Android load fix (pass 3, v1.1.0)

The pass-2 APK installed but showed nothing. Cause: `MainActivity.hardenWebView()` replaced Capacitor's
`BridgeWebViewClient` with a plain `WebViewClient`. Capacitor serves the packaged files for
`https://localhost` inside `BridgeWebViewClient.shouldInterceptRequest()`. With the plain client the
WebView requested a real localhost over the network and got nothing. The fix extends
`BridgeWebViewClient`, overrides only navigation, SSL and main-frame errors, and keeps the local
asset server. A native error page and a JS boot guard (`public/boot.js`) plus a React error boundary
now show a readable message instead of a blank screen.

## Run the web build

```bash
npm install
npm run build
npm run preview        # http://localhost:3000
```

## Android

Requirements: JDK 17, Android SDK (platform 34, build-tools 34, cmake 3.22.1, NDK 26.1.10909125).

```bash
export JAVA_HOME=/path/to/jdk17
export ANDROID_HOME=/path/to/android-sdk
export ANDROID_NDK_HOME=$ANDROID_HOME/ndk/26.1.10909125
scripts/build-llama-android.sh arm64-v8a armeabi-v7a   # builds llama.cpp b4568 + JNI into android/app/src/main/jniLibs
npx cap sync android
cd android && ./gradlew assembleDebug
# APK -> android/app/build/outputs/apk/debug/app-debug.apk
```

`android/llama.cpp` and `android/app/src/main/jniLibs` are build outputs and are not in git.
`gradle/wrapper/gradle-wrapper.jar` is a binary and is not in the GitHub mirror either:
regenerate it with `gradle wrapper --gradle-version 8.2.1` in `android/` (or use the `gradle`
CLI as the GitHub Actions workflow does, which needs no wrapper jar).

The APK release asset is built and uploaded by the GitHub Actions workflow
(`.github/workflows/build.yml`, Android job) to the `apk-latest` release on every push to main.

## Windows and Linux (Electron)

```bash
npm run electron:start          # run the desktop shell
npm run electron:build:linux    # AppImage + deb in release/
npm run electron:build:win      # Windows NSIS installer .exe (run on Windows)
```

GitHub Actions builds both on `windows-latest` and `ubuntu-latest` and attaches them to the
`build-latest` pre-release.

The Electron shell loads the same `dist/` build through a custom `ultron://` scheme with
context isolation, sandbox, no Node in the window, denied permissions and no remote navigation.

## iOS

See [docs/ios.md](docs/ios.md). The Xcode project is in `ios/App`.
GitHub Actions (`macos-14`) runs Cap sync and builds an **unsigned** `App.xcarchive`; signing and
installing on an iPhone needs Zarif's Apple account/team in Xcode.

## CI (GitHub Actions)

One workflow, jobs per OS: `web` (typecheck + build), `android` (APK arm64-v8a + armeabi-v7a,
release upload), `ios` (unsigned archive on macOS), `windows` (installer .exe), `linux`
(AppImage + deb). `workflow_dispatch` can also start it by hand.

## Docs

- [docs/repos.md](docs/repos.md) — 101 repos studied and what was taken
- [docs/security.md](docs/security.md) — security design, self-attack phase and fixes
- [docs/testing.md](docs/testing.md) — what was tested and how
- [docs/sites.md](docs/sites.md) — web hosting details
- [docs/screenshots.md](docs/screenshots.md) — desktop 1440x900 and phone 390x844 screenshots
- [docs/ios.md](docs/ios.md) — iOS notes

## Project layout

```
src/                 React + TypeScript web core (shared by web, Android, iOS, desktop)
  lib/               db (IndexedDB), crypto (Keystore/WebCrypto), sha256, providers, llm, llama (engines), models (catalog), store, strings, tools
  screens/           Start, Chat, API Center, Local Brain, Rename, Settings, Lock
  components/        Avatar slot, Spinner, round bubble loading button
android/             Capacitor Android project + native llama.cpp bridge (Java + JNI) + Keystore vault
ios/                 Capacitor iOS Xcode project
electron/            Electron main process (Windows/Linux)
worker/              Cloudflare Worker that serves dist/ with strict security headers
scripts/             llama.cpp Android build script, e2e flow test, security self-attack
docs/                repos, security, testing, screenshots, ios, sites
```
