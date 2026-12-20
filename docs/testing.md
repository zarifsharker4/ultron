# Testing report

## Pass 3 (v1.1.0, Android load fix, 50 more repos) — 20 December 2026

| Check | Result |
|-------|--------|
| TypeScript `npx tsc --noEmit` | Pass, 0 errors |
| Web build `npx vite build` | Pass |
| Android Java compile (`gradle compileDebugJavaWithJavac`) | Checked by GitHub Actions Android job (no Android SDK in this VM) |
| Pass 3 UI flow `tmp/p3.cjs` (headless Chromium, 1440x900 and 390x844, mocked SSE stream) | **44 of 44 pass**, 0 console/page errors, no horizontal overflow |
| Security self-attack `scripts/security/attack.cjs` on fresh snapshot | **11 of 11 pass** |
| Preview deploy https://ultron-g9ekwu-preview.freebuff.site | Boots: hero title visible, `window.__ultronBootOk` true, no overflow |
| Production deploy https://ultron-g9ekwu.freebuff.site | Published with the same `dist` |

Pass 3 `tmp/p3.cjs` checks: app boots with boot flag and no errors; add key + live test with
mocked provider; streaming bubble with live cursor then final answer; Markdown bold, list,
code block, safe https link (`rel=noopener`), `javascript:` link stays text, no script/img/onerror
in reply; copy reply; Retry; `/calc 12*8+4` = 100; `rename Ultron to Nova` changes every brand
label and rename back; history search, inline rename, delete with confirm; Export downloads JSON
with chats and no API key; Import adds 2 chats, a `<script>` in a title does not run; Models shows
storage use; boot guard with app bundle blocked shows "ULTRON START TIMED OUT" screen with Reload;
phone layout checks (sidebar hidden, bottom nav, key add, markdown reply, history drawer, Export,
New chat, `/help`, rename, all screens no overflow).

### Pass 3 honest gaps

- The new APK was **not installed or opened on a phone** (no phone, no adb, no emulator here).
  The load-failure cause and fix come from the code and Capacitor's `BridgeWebViewClient` source.
- Native Keystore encrypt/decrypt, native llama.cpp generate, native download resume against
  Hugging Face, real paid streaming with a real key: not executed here.
- Debug-signed APK; iOS unsigned; Windows/Linux builds not launched here.

## Pass 2 (UI redesign, security fixes, CI)

| Check | Result |
|-------|--------|
| TypeScript `npx tsc --noEmit` | Pass, 0 errors |
| Web build `npx vite build` | Pass |
| Android Java compile (`gradle compileDebugJavaWithJavac`, after `npx cap sync android`) | Pass (new Keystore vault + external-link code compiles) |
| Flow test `scripts/e2e/flow.cjs` (redesigned UI, 1440x900 and 390x844) | Pass, no page errors, no horizontal overflow on every screen, fresh screenshots written to `docs/screenshots/` |
| PIN lock | Pass: set PIN, Lock now shows lock screen, wrong PIN shows "Wrong PIN.", right PIN unlocks, reload asks PIN again, turn off works |
| Update check | Pass: `api.github.com` request made with no CSP error |
| SHA-256 (browser path) | Pass: `src/lib/sha256.ts` matches Node `crypto` on 10 random sizes, incremental updates and Blob mode |
| Security self-attack on fresh snapshot (`tmp/attack`, port 3200) | Pass 11 / 11 |
| CI run 40 on `26280fe` | All 5 jobs pass: web, Android APK, iOS unsigned archive, Windows .exe, Linux AppImage + .deb |

All browser tests ran in headless Chromium (Playwright 1.49) on a build of the final source.
Test scripts are in `scripts/e2e/flow.cjs` and `scripts/security/attack.cjs` (they need Playwright
installed separately; it is not a project dependency).

### CI results (GitHub Actions run 40, commit 26280fe)

| Job | Result | Output |
|-----|--------|--------|
| Web core (typecheck + build) | Pass | artifact `ultron-web-dist` |
| Android APK (arm64-v8a + armeabi-v7a, llama.cpp) | Pass | `Ultron-debug.apk` (26,767,301 bytes, both ABI `.so` verified inside) uploaded to release `apk-latest` |
| iOS (unsigned xcarchive, macos-latest) | Pass | `Ultron-ios-unsigned-xcarchive.zip` (11.6 MB) + `Ultron-ios-web-public.zip` on release `build-latest` |
| Windows installer (.exe) | Pass | `Ultron-1.0.0-win-x64-setup.exe` (93.1 MB) on `build-latest` |
| Linux (.AppImage + .deb) | Pass | `Ultron-1.0.0-linux-x86_64.AppImage` (125.6 MB) + `Ultron-1.0.0-linux-amd64.deb` (80.2 MB) on `build-latest` |

These artifacts were built by CI; they were not installed or launched here (no device, Mac or Windows).

### Build checks (pass 1-2)

| Check | Command | Result |
|-------|---------|--------|
| TypeScript | `npx tsc --noEmit` | Pass, 0 errors |
| Web build | `npx vite build` | Pass |
| Android debug APK | `scripts/build-llama-android.sh arm64-v8a armeabi-v7a` + `./gradlew assembleDebug` | Pass, `app-debug.apk` 27,042,161 bytes |
| Linux desktop | `npm run electron:build:linux` | Pass |
| iOS project | `npx cap add ios` | Project generated (not compiled; needs macOS + Xcode) |
| Sites deploy | `sites deploy` preview + production, published | Pass, live at https://ultron-g9ekwu.freebuff.site |

### Layout and flow test (390x844 phone and 1440x900 desktop)

`node scripts/e2e/flow.cjs` — final run: **all pass, no page errors**.

| Step | Desktop 1440x900 | Phone 390x844 |
|------|------------------|---------------|
| Start screen renders, correct layout (sidebar vs bottom tabs) | Pass, no overflow | Pass, no overflow |
| Chat: `/calc 12*8+4` -> `100`, `/help`, `/time` | Pass | Pass (`(2+3)*7 = 35`) |
| Rename via chat ("rename Ultron to Vega/Nova") updates brand, placeholder, greeting; `/rename` back | Pass | Pass |
| Chat with no key gives readable message | Pass | - |
| API Center: key format detection, add, live test, masked hint, model edit, on/off toggle, remove with confirm | Pass | Pass |
| Key test against provider with fake key shows readable error | Pass: HTTP 401 message | Pass: HTTP 401 message |
| Local Brain: device info, 8 models, fit badge, recommended model, engine label | Pass | Pass |
| Rename screen preview + save | Pass | Pass (opened from Settings) |
| Settings, storage stats | Pass | Pass |
| Keyboard shortcut `Alt+2` switches screen | Pass | - |
| History sheet opens with chat list | - | Pass |
| Wipe all data (type WIPE): every store empty, name back to Ultron | Pass | - |
| No horizontal overflow on any screen | Pass (docW = vw = 1440) | Pass (docW = vw = 390) |

Screenshots (both widths) are in [docs/screenshots](screenshots): start, chat, keys, models, rename, settings.

### Local model run (real llama.cpp WebAssembly)

Because the VM's headless Chromium quota is only ~270 MB, the 491 MB Qwen model could not finish
downloading there. The engine itself was verified with a real tiny GGUF (ggml-org TinyStories 15M)
served locally to a temporary copy of the app:

- Download: progress shown, file stored in OPFS cache: pass (94 MB in 31 s).
- Load and use: model loaded through llama.cpp WASM: pass (62 s total on 2 shared cores).
- Chat "Once upon a time" produced a real generated answer from the local model: pass.
- Re-running "Run test prompt" exposed "Module is already initialized"; fixed in `loadModel`.
- Catalog Qwen2.5 0.5B through the relay: download started and showed progress, then hit the VM disk quota with a readable error. Full 0.5B download + run was not completed in the VM.

### Live site test (https://ultron-g9ekwu.freebuff.site)

- Page loads, phone layout works, security headers present.
- Rename in chat -> reload keeps the new name.
- Key detection and live test -> readable provider error.
- Wipe all data -> back to "Ultron".
- Relay: `HEAD /dl/qwen2.5-0.5b-q4` 200 with size header; `OPTIONS` 204; unknown id 404; POST 405; traversal 400.
- Only console noise: Cloudflare's injected beacon script.

### Not tested here (needs a real device)

- Installing and using the APK on Zarif's Infinix Hot 20i (Android 12, 4 GB RAM).
- Native llama.cpp load/generate on Android, model download into app storage, checksum check, native resume.
- Uninstall/reinstall behaviour on Android and iOS.
- Windows build, iOS build, Electron AppImage launch.
- A real paid chat request to a provider with a valid API key.
