# Security self-attack suite

`scripts/security/attack.cjs` runs 11 checks against a snapshot copy of the app (base URL in `BASE`).
It needs Playwright installed separately (`NODE_PATH=/path/to/playwright/node_modules`). It was run in
pass 2 and pass 3: 11 of 11 checks pass. See `docs/security.md`.
