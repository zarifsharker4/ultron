# Ultron screenshots (redesigned UI, pass 2)

Phone: 390 x 844. Desktop: 1440 x 900. Taken from the real build by `scripts/e2e/flow.cjs`
(headless Chromium). The PNG files live in `docs/screenshots/` in the git branch and are also
served from the live site so they can be viewed without cloning:

## Desktop (1440 x 900)

| Screen | Image |
|--------|-------|
| Start | ![desktop start](https://ultron-g9ekwu.freebuff.site/screenshots/desktop-start.png) |
| Chat | ![desktop chat](https://ultron-g9ekwu.freebuff.site/screenshots/desktop-chat.png) |
| API Center | ![desktop keys](https://ultron-g9ekwu.freebuff.site/screenshots/desktop-keys.png) |
| Local Brain (models) | ![desktop models](https://ultron-g9ekwu.freebuff.site/screenshots/desktop-models.png) |
| Rename | ![desktop rename](https://ultron-g9ekwu.freebuff.site/screenshots/desktop-rename.png) |
| Settings | ![desktop settings](https://ultron-g9ekwu.freebuff.site/screenshots/desktop-settings.png) |

## Phone (390 x 844)

| Screen | Image |
|--------|-------|
| Start | ![phone start](https://ultron-g9ekwu.freebuff.site/screenshots/phone-start.png) |
| Chat | ![phone chat](https://ultron-g9ekwu.freebuff.site/screenshots/phone-chat.png) |
| Chat history | ![phone chat history](https://ultron-g9ekwu.freebuff.site/screenshots/phone-chat-history.png) |
| API Center | ![phone keys](https://ultron-g9ekwu.freebuff.site/screenshots/phone-keys.png) |
| Local Brain (models) | ![phone models](https://ultron-g9ekwu.freebuff.site/screenshots/phone-models.png) |
| Rename | ![phone rename](https://ultron-g9ekwu.freebuff.site/screenshots/phone-rename.png) |
| Settings | ![phone settings](https://ultron-g9ekwu.freebuff.site/screenshots/phone-settings.png) |

## Regenerate

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 3000 &
SHOTS=./docs/screenshots/ node scripts/e2e/flow.cjs
```

Note: PNG binaries are not in the GitHub mirror (the push tool only accepts text and rejects
binary payloads). `public/screenshots/` holds the same files so the live site shows them.
