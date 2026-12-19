# Ultron

One private AI assistant for Android, iOS, Windows and Linux.
Dark red and black. No account, no sign-in, no tracking.
API keys and local AI models stay on your device.

- Web build (free to open, no sign-in): https://ultron-g9ekwu.freebuff.site
- Android APK: https://github.com/zarifsharker4/ultron/releases/download/apk-latest/Ultron-debug.apk

## What it does

- **Chat** with history, tools and slash commands (`/help`, `/time`, `/calc 2+2`, `/rename Ultron to Nova`, `/clear`).
- **API Center**: add many keys, auto-detect the provider from the key shape (no provider picker), pick a model per key, test, enable/disable, remove. Keys are encrypted at rest with AES-GCM 256.
- **Local Brain**: built-in GGUF catalog with free Hugging Face links (SHA-256 pinned). Download inside the app with progress, then load and run on the device. Native llama.cpp on Android (baseline armv8-a arm64-v8a + armeabi-v7a, downloads straight from Hugging Face and verifies SHA-256), llama.cpp WebAssembly (wllama main + compat builds bundled, no CDN) on web and desktop. In a browser, the download goes through the app's stateless catalog-only relay (`/dl/<modelId>` in `worker/index.js`) because the Hugging Face CDN blocks browser fetches; Android does not use the relay.
- **Rename**: type `rename Ultron to Nova` in chat, or use the Rename screen. Every label comes from one strings map.
- **Settings**: avatar slot (drop `public/avatar/marble.png` or pick an image), storage use, security notes, Wipe all data (same as uninstall).
- **Two layouts**: phone (top bar + bottom tabs) and desktop (sidebar + wider panes + keyboard shortcuts).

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
The release asset is built from this exact project and published to the `apk-latest` release.

## Windows and Linux (Electron)

```bash
npm run electron:start          # run the desktop shell
npm run electron:build:linux    # AppImage + unpacked dir in release/
npm run electron:build:win      # Windows portable exe (run on Windows, or Linux with wine)
```

The Electron shell loads the same `dist/` build through a custom `ultron://` scheme with
context isolation, sandbox, no Node in the window, denied permissions and no remote navigation.

## iOS

See [docs/ios.md](docs/ios.md). The Xcode project is in `ios/App`.

## Docs

- [docs/repos.md](docs/repos.md) — 51 repos studied and what was taken
- [docs/security.md](docs/security.md) — security design, self-attack phase and fixes
- [docs/testing.md](docs/testing.md) — what was tested and how
- [docs/sites.md](docs/sites.md) — web hosting details
- [docs/screenshots](docs/screenshots) — desktop 1440x900 and phone 390x844 screenshots

## Project layout

```
src/                 React + TypeScript web core (shared by web, Android, iOS, desktop)
  lib/               db (IndexedDB), crypto (AES-GCM), providers (key detection), llm, llama (engines), models (catalog), store, strings, tools
  screens/           Start, Chat, API Center, Local Brain, Rename, Settings
  components/        Avatar slot, Spinner, round bubble loading button
android/             Capacitor Android project + native llama.cpp bridge (Java + JNI)
ios/                 Capacitor iOS Xcode project
electron/            Electron main process (Windows/Linux)
worker/              Cloudflare Worker that serves dist/ with strict security headers
scripts/             llama.cpp Android build script, e2e flow test
docs/                repos, security, testing, screenshots
```
