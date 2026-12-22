# Solaris Coast — Mobile Build Guide (iOS IPA & Android APK)

This cloud environment runs on Linux without macOS/Xcode or the Android SDK, so native `.ipa` and `.apk` binaries cannot be compiled directly inside the preview sandbox. Instead, this repository is pre-configured with **Capacitor** and a **GitHub Actions CI workflow** that automatically compiles both binaries and publishes them to **Releases → `v1`**.

## Option 1: Automatic Cloud Build via GitHub (Recommended)

1. Push/sync this project to a GitHub repository named `solaris-coast` (use the **GitHub** button in chat).
2. GitHub Actions automatically runs `.github/workflows/build-mobile.yml` on push to `main` (or trigger it manually under the **Actions** tab → **Build Solaris Coast Mobile (APK & IPA)** → **Run workflow**).
3. When both jobs finish, open **Releases → `v1`** to download:
   - `solaris-coast-v1.apk` (installable directly on Android devices)
   - `solaris-coast-v1.ipa` (unsigned iOS package — install onto an iPhone XR via **AltStore**, **Sideloadly**, or re-sign in **Xcode** with your Apple ID / Developer team)

## Option 2: Local Native Build

```bash
npm install
npm run build
npm install --no-save @capacitor/core@6 @capacitor/cli@6 @capacitor/android@6 @capacitor/ios@6
npx cap add android
npx cap add ios
npx cap sync
```

- **Android Studio / APK:** `npx cap open android` → Build → Build Bundle(s) / APK(s) → Build APK(s).
- **Xcode / iOS IPA (macOS required):** `npx cap open ios` → select your Apple Developer Team under Signing & Capabilities → choose your iPhone XR or *Any iOS Device (arm64)* → Product → Archive.

## Target Device Notes (iPhone XR)

- Recommended preset: **Balanced** or **Performance** (switchable in-game under **Pause → Graphics**).
- Keep **Adaptive Resolution** enabled so internal render scaling adjusts smoothly based on measured frame time.
- Avoid closing the WebView background audio context — tap once on the menu/intro screen to unlock Web Audio.
