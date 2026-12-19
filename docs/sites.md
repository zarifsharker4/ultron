# Ultron web build on Freebuff Sites

- Site ID: b6f0a2c4-1d3e-4f5a-9b7c-2e8d4a6f0c19
- Production URL (published): https://ultron-g9ekwu.freebuff.site
- Preview URL: https://ultron-g9ekwu-preview.freebuff.site
- Deploy manifest: sites-manifest.json
- Worker: worker/index.js
  - serves the static Vite build (`dist/`) with strict security headers (CSP, HSTS, nosniff, DENY, no-referrer, Permissions-Policy)
  - `/dl/<modelId>`: stateless relay for the 8 catalog GGUF files from Hugging Face, used only by browser builds
    (the Hugging Face CDN blocks browser fetches with its bot challenge). Unknown ids 404, non-GET/HEAD 405, ranges supported.
- Security check on the live URL: CSP header present; Cloudflare's own analytics beacon is blocked by our CSP;
  rename, key detection/test, wipe and relay checks pass (see docs/testing.md).

Redeploy after `npm run build`:

```bash
# Freebuff Sites tool: sites deploy preview manifestPath=sites-manifest.json, then production, then set_published production=true
```
