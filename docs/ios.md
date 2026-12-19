# Build Ultron for iOS

The Capacitor iOS project is in `ios/App`. It was generated with `npx cap add ios` on Linux.
Building the app itself needs a Mac with Xcode (this project could not run Xcode in the Linux VM).

## Steps on a Mac

1. Install Xcode 15 or newer and CocoaPods: `sudo gem install cocoapods`.
2. Get the repo: `git clone https://github.com/zarifsharker4/ultron && cd ultron`
3. Install web dependencies and build the web assets:
   ```bash
   npm install
   npm run build
   npx cap sync ios
   cd ios/App && pod install
   ```
4. Open `ios/App/App.xcworkspace` in Xcode.
5. Select the `App` scheme and a simulator or a connected iPhone.
6. Set a Team under Signing & Capabilities (bundle id is `com.zarif.ultron`).
7. Press Run. For a phone: trust the developer in Settings -> General -> VPN & Device Management.

## What works on iOS

- The full web core: chat, API Center, rename, settings, wipe, local history.
- Local models run through the same llama.cpp WebAssembly engine as the web build.
  On iOS WebKit the multi-thread WebAssembly path may need the compat build of wllama.
  If a model fails to load, the app shows a readable error box. A native iOS llama.cpp
  xcframework would remove this limit; it is not included yet (see docs/security.md gaps).

## Notes

- No extra permissions are requested (no microphone, camera or tracking).
- `ios/App/App/public` is filled by `npx cap sync ios` and is not committed.
- Local data lives in the app's WebView storage. Removing the app deletes it.
