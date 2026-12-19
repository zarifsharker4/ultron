# Ultron security

## Controls in the shipped app

| Area | Control |
|------|---------|
| Accounts | No account, no sign-in, no backend for user data. The app opens straight into the assistant. |
| Local data | One IndexedDB database `ultron` (stores: `kv`, `keys`, `chats`, `models`, `audit`). Nothing is synced. |
| Keys at rest | AES-GCM 256 per key (`v1.<iv>.<ciphertext>`). The wrapping key is created on the device, is non-extractable and never leaves the WebView. |
| Key display | Only the last 4 characters are stored as a non-secret hint. The full key is never shown again. |
| Key in transit | Sent only in an `Authorization` / `x-api-key` / `x-goog-api-key` header to the provider that owns the key. Never in a URL. Provider error text has the key redacted. |
| Provider choice | Detected from the key shape by code (`src/lib/providers.ts`). No provider picker, no guessing across hosts. |
| Network | Strict CSP `connect-src` allowlist (provider hosts + Hugging Face + the app's own model relay). No cleartext: all URLs are HTTPS; Android has `usesCleartextTraffic=false` + `network_security_config`; Worker is HTTPS only. |
| Telemetry | None. No analytics, no crash reporting, no remote logging, no debug endpoints. |
| XSS | React text rendering only. No `dangerouslySetInnerHTML`, no `innerHTML`, no `eval`. QA sends HTML payloads in chat, key labels and rename. |
| Android WebView | `setAllowFileAccess(false)`, `setAllowContentAccess(false)`, `setAllowFileAccessFromFileURLs(false)`, `setAllowUniversalAccessFromFileURLs(false)`, `MIXED_CONTENT_NEVER_ALLOW`, no geolocation, WebView debugging disabled, SSL errors cancel, navigation away from the app blocked. |
| Android manifest | `allowBackup=false`, `fullBackupContent=false`, `dataExtractionRules` exclude everything, only `INTERNET` permission, only the launcher activity is exported (`FileProvider` is `exported=false`). |
| Model downloads (Android) | Native bridge accepts only `https://huggingface.co/...`, safe file name regex `^[A-Za-z0-9._-]{1,80}\.gguf$`, canonical-path check inside app-private `files/models`, Content-Length check, SHA-256 pin check, `.part` file removed on failure. |
| Model downloads (web/Electron) | Relay `https://ultron-g9ekwu.freebuff.site/dl/<modelId>` serves only the 8 catalog ids from their Hugging Face URLs. Unknown ids 404, other methods 405, ranges only. No open proxy. |
| Third-party WASM | Both llama.cpp WebAssembly builds (main + compat) are bundled in the app. No CDN is used. |
| Electron | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, no preload, custom `ultron://` scheme, navigation blocked, window.open denied (https links go to the system browser), all permissions denied, response headers `nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`. |
| Wipe | Settings -> Wipe all data deletes every store, Web Storage, Cache Storage and reloads. Same effect as uninstall. |
| Secrets in git | No keys, keystores or `.env` files in the repo. `.gitignore` excludes build output and native libs. |

## Self-attack phase

Method: a snapshot copy of the app was built in `tmp/attack` (not part of the app build, not in git)
and served on `http://127.0.0.1:3200`. The attack script `scripts/security/attack.cjs` ran against
that copy and against the live relay on the Sites URL. Static checks ran on the real source.
The real app in `src/` was fixed and re-tested after each finding; the snapshot was then refreshed
and the full suite re-run.

### Result: 11 of 11 checks pass (attacks failed)

| Check | Attack tried | Result |
|-------|--------------|--------|
| A1 | Inline `<script>` and `data:` script injection, CSP review | Blocked. CSP is `script-src 'self' 'wasm-unsafe-eval'`, no `unsafe-eval`, `object-src 'none'`. |
| A2 | Stored XSS in chat: `<img onerror>` + `<script>` | Rendered as plain text. No element created, no handler ran. |
| A3 | HTML in rename command | Rejected by name validation; name stays `Ultron`. |
| A4 | HTML in API key label | Rendered as plain text. No element created, no handler ran. |
| A5 | Key extraction from IndexedDB, localStorage, sessionStorage | Full key not present anywhere. Only `v1.` AES-GCM ciphertext + last-4 hint. Wrapping key is a non-extractable `CryptoKey`. |
| A6 | Key exfiltration: capture every request during add/test/chat | Key appears only in headers to the provider host (or nowhere). Not in any URL. No requests to any other host. |
| A7 | Key leak in provider error text | Provider echo is redacted; full key absent. |
| A8 | Key in Web Storage / suspicious globals | None. |
| A9 | Second "device" (fresh browser context) tries to read the first device's keys/chats | Sees default name, 0 keys, 0 messages. |
| A10 | Wipe bypass check | Every store count is 0, localStorage/sessionStorage/caches empty. |
| A11 | Relay as open proxy: unknown id, `..%2f` traversal, POST, query injection | `404`, `400`, `405`, catalog id still returns the pinned 491,400,032-byte Qwen file only. |

### Static checks (all clean)

- No real key patterns in `src`, `electron`, `worker`, Android Java/res (only format regexes and `sk-...` hints).
- No `http://` URLs in app code (only `localhost`/`127.0.0.1` preview guard in the Worker).
- No `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`, `document.write` in `src`.
- No `console.log` of secrets in `src`.
- No analytics/telemetry/beacon code.
- No `.env`, keystore or SSH key files in git.
- APK manifest checked with `aapt2`: only `INTERNET` permission, `allowBackup=false`, targetSdk 34.

### Findings fixed during the phase

| # | Finding | Fix |
|---|---------|-----|
| F1 | In a browser, direct downloads from `huggingface.co` hit the CDN bot challenge (HTTP 405, AWS WAF page). | Added the stateless catalog-only relay in the Worker (`/dl/<modelId>`) for browser builds. Android still downloads directly from Hugging Face. Relay tested against open-proxy use. |
| F2 | Sentry of third-party code: wllama fetched its compat WASM from `cdn.jsdelivr.net`, which CSP blocked (and would be remote code). | Bundled `@wllama/wllama-compat@4.1.0` locally; no CDN. |
| F3 | Relay accepted `POST` on `/dl/...` (attack A11 found it). | Only `GET`, `HEAD`, `OPTIONS` allowed; others `405`. Re-tested. |
| F4 | Model downloads had no integrity check. | Added Hugging Face SHA-256 (LFS oid) for all 8 models to the catalog; Android native downloader verifies SHA-256 while streaming and deletes the file on mismatch. |
| F5 | Re-running a loaded model failed with "Module is already initialized". | `loadModel` is now a no-op when the same model is already loaded. |
| F6 | Key test right after adding a key did nothing (stale React closure). | `testKeyRecord` reads the record from IndexedDB when it is not yet in state. |
| F7 | `frame-ancestors` in the meta CSP was ignored and logged a console error. | Removed from the meta tag; kept as an HTTP header in the Worker (and Electron sets `X-Frame-Options: DENY`). |
| F8 | Typecheck and flow test harness needed CSP-safe polling (Playwright `waitForFunction` uses eval, which our CSP blocks — by design). | Tests use plain `page.evaluate` polling. This confirms CSP blocks eval in the real page. |

## Honest gaps (not fixed yet)

1. **Key protection level**: the AES key lives in the same IndexedDB as the ciphertext (as a non-extractable `CryptoKey`). This stops casual inspection, backups and other origins, but not a rooted device or malware with app data access. Android Keystore is not wired in yet. There is no PIN/biometric lock.
2. **Web/Electron download integrity**: Android verifies SHA-256; browser/Electron downloads rely on HTTPS + pinned relay + size, without a hash check in the browser.
3. **Debug APK**: the published APK is a debug build (debug-signed, debuggable). Build a release APK with your own keystore for daily use. WebView remote debugging is turned off in code.
4. **Cloudflare beacon**: `*.freebuff.site` pages get a Cloudflare analytics beacon injected at the edge. Our CSP blocks it (seen as a CSP console error on the live URL), so it does not run, but it cannot be removed from Cloudflare's response.
5. **Native llama.cpp on Android** was compiled and packaged, but could not be executed here (no Android device or emulator). Only the WebAssembly engine was run end to end. JNI logic compiles and links; the first real-phone test is still required.
6. **iOS**: local models would use the WebView WASM path (compat build bundled); the Xcode build and a native iOS llama.cpp framework were not produced or tested.
7. **Electron builds**: the Linux AppImage was built; it was not launched here (no display). The Windows portable build script was not run (needs Windows or wine).
8. **No streaming**: answers arrive in one piece. Stop button aborts cloud requests; the native local generation ignores the stop signal.
9. **Real-key chat**: API chat was tested for error handling with fake keys only (providers return 401/400). A successful paid call with a real key was not possible without a key.
10. **Not carried over from Vecna**: voice wake word, speech, accessibility app automation.
