# Ultron security

## Controls in the shipped app

| Area | Control |
|------|---------|
| Accounts | No account, no sign-in, no backend for user data. The app opens straight into the assistant. |
| Local data | One IndexedDB database `ultron` (stores: `kv`, `keys`, `chats`, `models`, `audit`). Nothing is synced. |
| Keys at rest | Android: wrapped by a non-exportable AES-256-GCM key inside the Android Keystore (`v2.<iv>.<ciphertext>`, hardware-backed where the device supports it). Web/desktop/iOS fallback: AES-GCM 256 (`v1.<iv>.<ciphertext>`) with a non-extractable WebCrypto key in IndexedDB. Nothing leaves the device. |
| App lock | Optional PIN (4-8 digits). Stored only as a PBKDF2-SHA-256 hash (60,000 iterations, per-install salt). Lock screen appears on every app open; wrong PIN is rejected. |
| Key display | Only the last 4 characters are stored as a non-secret hint. The full key is never shown again. |
| Key in transit | Sent only in an `Authorization` / `x-api-key` / `x-goog-api-key` header to the provider that owns the key. Never in a URL. Provider error text has the key redacted. |
| Provider choice | Detected from the key shape by code (`src/lib/providers.ts`). No provider picker, no guessing across hosts. |
| Network | Strict CSP allowlist: `connect-src` = provider hosts + Hugging Face + api.github.com (update check) + the app's own model relay; `script-src` allows the Cloudflare beacon host that Freebuff injects at the edge (it is part of the host, not app code). No cleartext: all URLs are HTTPS; Android has `usesCleartextTraffic=false` + `network_security_config`; Worker is HTTPS only. |
| Telemetry | None. No analytics, no crash reporting, no remote logging, no debug endpoints. |
| XSS | React text rendering only. No `dangerouslySetInnerHTML`, no `innerHTML`, no `eval`. QA sends HTML payloads in chat, key labels and rename. |
| Android WebView | `setAllowFileAccess(false)`, `setAllowContentAccess(false)`, `setAllowFileAccessFromFileURLs(false)`, `setAllowUniversalAccessFromFileURLs(false)`, `MIXED_CONTENT_NEVER_ALLOW`, no geolocation, WebView debugging disabled, SSL errors cancel, navigation away from the app blocked. Keeps Capacitor's `BridgeWebViewClient` so the local asset server still works. |
| Android manifest | `allowBackup=false`, `fullBackupContent=false`, `dataExtractionRules` exclude everything, only `INTERNET` permission, only the launcher activity is exported (`FileProvider` is `exported=false`). |
| Model downloads (Android) | Native bridge accepts only `https://huggingface.co/...`, safe file name regex `^[A-Za-z0-9._-]{1,80}\.gguf$`, canonical-path check inside app-private `files/models`, Content-Length check, SHA-256 pin check, `.part` file kept for resume and removed on checksum mismatch. |
| Model downloads (web/Electron) | Relay `https://ultron-g9ekwu.freebuff.site/dl/<modelId>` serves only the 8 catalog ids from their Hugging Face URLs. Unknown ids 404, other methods 405, ranges only. No open proxy. After download the browser computes SHA-256 over the stored file in 16 MB chunks (`src/lib/sha256.ts`) and compares it with the catalog hash; a mismatch deletes the file and shows an error. |
| Updates | Settings reads `api.github.com/repos/zarifsharker4/ultron/releases` (public data only, no key). The APK link opens in a new tab on web/desktop and in the system browser on Android (WebView allowlist: github.com, objects.githubusercontent.com, huggingface.co, the app site). |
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
| A1 | Inline `<script>` and `data:` script injection, CSP review | Blocked. CSP is `script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com`, no `unsafe-eval`, `object-src 'none'`. |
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

### Pass 2 re-run (after security fixes)

Snapshot copy rebuilt in `tmp/attack` and served on `http://127.0.0.1:3200`; `scripts/security/attack.cjs`
ran against it with the live relay. **Result: 11 of 11 pass** (A1-A11).

### Findings fixed during the phase

| # | Finding | Fix |
|---|---------|-----|
| F1 | In a browser, direct downloads from `huggingface.co` hit the CDN bot challenge (HTTP 405, AWS WAF page). | Added the stateless catalog-only relay in the Worker (`/dl/<modelId>`) for browser builds. Android still downloads directly from Hugging Face. Relay tested against open-proxy use. |
| F2 | wllama fetched its compat WASM from `cdn.jsdelivr.net`, which CSP blocked (and would be remote code). | Bundled `@wllama/wllama-compat@4.1.0` locally; no CDN. |
| F3 | Relay accepted `POST` on `/dl/...` (attack A11 found it). | Only `GET`, `HEAD`, `OPTIONS` allowed; others `405`. Re-tested. |
| F4 | Model downloads had no integrity check. | Added Hugging Face SHA-256 (LFS oid) for all 8 models to the catalog; Android native downloader verifies SHA-256 while streaming and deletes the file on mismatch. |
| F5 | Re-running a loaded model failed with "Module is already initialized". | `loadModel` is now a no-op when the same model is already loaded. |
| F6 | Key test right after adding a key did nothing (stale React closure). | `testKeyRecord` reads the record from IndexedDB when it is not yet in state. |
| F7 | `frame-ancestors` in the meta CSP was ignored and logged a console error. | Removed from the meta tag; kept as an HTTP header in the Worker. |
| F8 | Test harness needed CSP-safe polling (Playwright `waitForFunction` uses eval, which our CSP blocks). | Tests use plain `page.evaluate` polling. |
| F9 | Keys wrapped only by WebCrypto key in the same IndexedDB; Android Keystore not wired. | `LlamaBridgePlugin` exposes `vaultStatus`, `wrapSecret`, `unwrapSecret` using an AndroidKeyStore AES-256-GCM key (`ultron_secret_wrap_v1`, non-exportable). `v2.` payloads on native, fallback `v1.` on web/desktop/iOS. |
| F10 | No app lock. | Optional PIN lock with PBKDF2-SHA-256 hash + salt; full-screen lock on every app open; wrong PIN rejected. |
| F11 | Web/desktop model downloads had no hash check. | Incremental SHA-256 (`src/lib/sha256.ts`) over the cached Blob, compared with the catalog hash; mismatch deletes the file. |
| F12 | Cloudflare beacon blocked by CSP. | CSP allows `https://static.cloudflareinsights.com` for scripts and `https://cloudflareinsights.com` + `https://api.github.com` for connections. The app itself makes no analytics calls. |

## Honest gaps (still open)

1. **Key protection level**: on Android the wrapping key is in the Android Keystore. On web/desktop/iOS the AES key lives in the same IndexedDB as the ciphertext (non-extractable `CryptoKey`), which stops casual inspection but not a rooted device or malware with app data access.
2. **Biometric unlock**: not wired. PIN lock is done.
3. **SHA-256 on web**: implemented and verified against Node crypto; no full download + verify of a real 0.5B+ file completed in this VM.
4. **Cloudflare beacon**: allowed by CSP instead of blocked; it is Cloudflare's edge script, not app code.
5. **Keystore vault on a real device**: Java compiles, but encrypt/decrypt could not run here.
6. **Debug APK**: the `apk-latest` APK is a debug build (debug-signed, debuggable). Build a release APK with your own keystore for daily use. WebView remote debugging is off in code.
7. **Native llama.cpp on Android** was compiled and packaged, but could not be executed here.
8. **iOS**: unsigned archive only; signing needs an Apple account in Xcode on a Mac.
9. **Electron builds**: built by CI; not launched here.
10. **Streaming**: cloud answers now stream over SSE. Local native generation still ignores the stop signal; cloud streaming stops at once.
11. **Real-key chat**: chat was tested with mocked streams; a paid call with a real key was not possible here.
12. **Not carried over from Vecna**: voice wake word, speech, accessibility app automation.

## Pass 3 security notes (20 December 2026)

- Markdown replies are rendered as React elements only; there is no `innerHTML` / `dangerouslySetInnerHTML` path. Links are allowlisted to `http`, `https` and `mailto`, open with `rel="noopener noreferrer nofollow"`, and `javascript:` or data links stay plain text.
- Chat import validates every field: JSON parse only, max 500 chats, max 2000 messages each, max 20000 chars per message, role limited to user/assistant, title cleaned and length-capped, unknown ids regenerated on collision. A `<script>` in an imported title did not run.
- Chat export contains chats only: no API keys, no encrypted key records, no settings.
- Streaming keeps the API key in the request header only. Errors are redacted as before.
- The WebView keeps `BridgeWebViewClient` (with `webContentsDebuggingEnabled=false`, no file access, no mixed content, strict TLS, external links only to the allowlist and only in the device browser). The native main-frame error page escapes the error text before putting it in HTML.
- `public/boot.js` is an external script allowed by `script-src 'self'`; no inline script was added to `index.html`.
- `scripts/security/attack.cjs` is now in the repository (it was local only in pass 2). Re-run on the pass-3 snapshot: 11 / 11 PASS.
- Prior gaps that remain: debug-signed APK, Keystore vault not run on a device, iOS unsigned, no real-key chat test, native engine not executed here, local model generation ignores the stop signal.
