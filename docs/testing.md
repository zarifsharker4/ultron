# Testing report

## Pass 2 (UI redesign, security fixes, CI) — added at the top

| Check | Result |
|-------|--------|
| TypeScript `npx tsc --noEmit` | Pass, 0 errors |
| Web build `npx vite build` | Pass |
| Android Java compile (`gradle compileDebugJavaWithJavac`, after `npx cap sync android`) | Pass (new Keystore vault + external-link code compiles) |
| Flow test `scripts/e2e/flow.cjs` (redesigned UI, 1440x900 and 390x844) | Pass, no page errors, no horizontal overflow on every screen, fresh screenshots written to `docs/screenshots/` |
| PIN lock | Pass: set PIN, Lock now shows lock screen, wrong PIN shows "Wrong PIN.", right PIN unlocks, reload asks PIN again, turn off works |
| Update check | Pass: `api.github.com` request made with no CSP error; before the CI run the card said "No APK asset in the latest releases yet." (correct, honest state) |
| SHA-256 (browser path) | Pass: `src/lib/sha256.ts` matches Node `crypto` on 10 random sizes, incremental updates and Blob mode |
| Security self-attack on fresh snapshot (`tmp/attack`, port 3200) | Pass 11 / 11 |
| CI workflow (`.github/workflows/build.yml`), run 40 on `26280fe` | **All 5 jobs pass**: web, Android APK, iOS unsigned archive, Windows .exe, Linux AppImage + .deb |

Pass 2 honest test gaps: Keystore encrypt/decrypt, a full browser SHA-256 verify of a 0.5B+ model, the
APK install/offline run, the Windows installer and the unsigned iOS archive were not executed on real
targets here (no device, no Mac, VM disk quota). Everything that could run in the VM is listed above.

All browser tests ran in headless Chromium (Playwright 1.49) on a build of the final source.
Test scripts are in `scripts/e2e/flow.cjs` and `scripts/security/attack.cjs` (they need Playwright
installed separately; it is not a project dependency).

## CI results (GitHub Actions run 40, commit 26280fe)

| Job | Result | Output |
|-----|--------|--------|
| Web core (typecheck + build) | Pass | artifact `ultron-web-dist` |
| Android APK (arm64-v8a + armeabi-v7a, llama.cpp) | Pass | `Ultron-debug.apk` (26,767,301 bytes, both ABI `.so` verified inside) uploaded to release `apk-latest` |
| iOS (unsigned xcarchive, macos-latest) | Pass | `Ultron-ios-unsigned-xcarchive.zip` (11.6 MB) + `Ultron-ios-web-public.zip` on release `build-latest` |
| Windows installer (.exe) | Pass | `Ultron-1.0.0-win-x64-setup.exe` (93.1 MB) on `build-latest` |
| Linux (.AppImage + .deb) | Pass | `Ultron-1.0.0-linux-x86_64.AppImage` (125.6 MB) + `Ultron-1.0.0-linux-amd64.deb` (80.2 MB) on `build-latest` |

These artifacts were built by CI; they were not installed or launched here (no device, Mac or Windows).

## 1. Build checks

| Check | Command | Result |
|-------|---------|--------|
| TypeScript | `npx tsc --noEmit` | Pass, 0 errors |
| Web build | `npx vite build` | Pass (assets: index js 223 kB, wllama wasm 9.7 MB, wllama-compat wasm 17 MB) |
| Android debug APK | `scripts/build-llama-android.sh arm64-v8a armeabi-v7a` + `./gradlew assembleDebug` | Pass, `app-debug.apk` 27,042,161 bytes |
| Linux desktop | `npm run electron:build:linux` | Pass, `Ultron-1.0.0-linux-x86_64.AppImage` 111 MB |
| iOS project | `npx cap add ios` | Project generated (not compiled; needs macOS + Xcode) |
| Sites deploy | `sites deploy` preview + production, published | Pass, live at https://ultron-g9ekwu.freebuff.site |

## 2. Layout and flow test (390x844 phone and 1440x900 desktop)

`node scripts/e2e/flow.cjs` — final run: **all pass, no page errors**.

| Step | Desktop 1440x900 | Phone 390x844 |
|------|------------------|---------------|
| Start screen renders, correct layout (sidebar vs bottom tabs) | Pass, no overflow | Pass, no overflow |
| Chat: `/calc 12*8+4` -> `100`, `/help`, `/time` | Pass | Pass (`(2+3)*7 = 35`) |
| Rename via chat ("rename Ultron to Vega/Nova") updates brand, placeholder, greeting; `/rename` back | Pass | Pass |
| Chat with no key gives readable message | Pass ("No API key is active...") | - |
| API Center: key format detection (OpenAI, Groq, Gemini), add, live test, masked hint, model edit, on/off toggle, remove with confirm | Pass | Pass |
| Key test against provider with fake key shows readable error | Pass: "The provider rejected this key (HTTP 401)..." | Pass: HTTP 401 message |
| Local Brain: device info, 8 models, fit badge, recommended model, engine label | Pass (engine: llama.cpp WebAssembly) | Pass |
| Rename screen preview + save | Pass | Pass (opened from Settings) |
| Settings, storage stats | Pass | Pass |
| Keyboard shortcut `Alt+2` switches screen | Pass | - |
| History sheet opens with chat list | - | Pass |
| Wipe all data (type WIPE): every store empty, name back to Ultron | Pass | - |
| No horizontal overflow on any screen | Pass (docW = vw = 1440) | Pass (docW = vw = 390) |

Screenshots (final build, both widths) are in [docs/screenshots](screenshots):
start, chat, keys (API center), models, rename, settings.

## 3. Local model run (real llama.cpp WebAssembly)

Because the VM's headless Chromium quota is only ~270 MB, the 491 MB Qwen model could not finish
downloading there. The engine itself was verified with a real tiny GGUF (ggml-org TinyStories 15M)
served locally to a temporary copy of the app:

- Download button: progress shown, file stored in OPFS cache: **pass** (94 MB in 31 s).
- Load and use: model loaded through llama.cpp WASM: **pass** (62 s total on 2 shared cores).
- Chat question "Once upon a time" produced a real generated answer from the local model
  (badge `local:TinyStories 15M`): **pass**.
- Re-running "Run test prompt" on the loaded model exposed "Module is already initialized";
  fixed in `loadModel` (later model runs on the same card need a re-test on a device).
- With the catalog Qwen2.5 0.5B model through the relay: download started at ~3-6 MB/s and
  showed progress, then hit the harness disk quota and showed the readable error
  "Cannot write past ... the storage is full" — a clear error, as required, but the full
  0.5B download + run was **not** completed in the VM.

### Android native engine

- llama.cpp tag b4568 built for `arm64-v8a` (baseline armv8-a, `GGML_NATIVE=OFF`) and
  `armeabi-v7a`; JNI wrapper `libultron_llama.so` linked against `libllama.so`.
- APK contains `lib/arm64-v8a/*.so` and `lib/armeabi-v7a/*.so` (verified with `unzip -l`).
- **Not executed**: no Android device or emulator in this environment.

## 4. Live site test (https://ultron-g9ekwu.freebuff.site)

- Page loads, phone layout works, security headers present (CSP, X-Frame-Options, nosniff, HSTS, referrer, permissions policy).
- Rename in chat -> reload keeps the new name (IndexedDB persists per origin).
- Key detection (Gemini `AIza...`) and live test -> readable provider error.
- Wipe all data -> back to "Ultron".
- Relay: `HEAD /dl/qwen2.5-0.5b-q4` 200 with size header; `OPTIONS` 204 with CORS; unknown id 404; POST 405; traversal 400.
- Only console noise: Cloudflare's injected beacon script, blocked by our CSP.

## 5. Security self-attack

See [docs/security.md](security.md). 11 of 11 checks pass on the snapshot copy; static checks clean.

## 6. Not tested here (needs a real device)

- Installing and using the APK on Zarif's Infinix Hot 20i (Android 12, 4 GB RAM).
- Native llama.cpp load/generate on Android, model download into app storage, checksum check.
- Uninstall/reinstall behaviour on Android and iOS.
- Windows portable build and iOS build.
- Electron AppImage launch (no display in VM).
- A real paid chat request to a provider with a valid API key.
