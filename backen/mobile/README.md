# Android APK packaging

This Cordova wrapper starts the existing Express backend with `nodejs-mobile-cordova`, then opens the bundled web app from `http://127.0.0.1:3000`.

## Requirements

- Node.js and npm
- Android SDK
- Android NDK
- Java JDK supported by your installed Cordova Android version
- `ANDROID_HOME` or `ANDROID_SDK_ROOT` configured
- `ANDROID_NDK_HOME` configured

## First setup

```bash
cd backen/mobile
npm install
npm run prepare:android
```

## Build debug APK

```bash
cd backen/mobile
npm run build:android
```

The debug APK is generated under:

```text
backen/mobile/platforms/android/app/build/outputs/apk/debug/
```

## Build release APK

```bash
cd backen/mobile
npm run build:android:release
```

The unsigned release APK is generated under:

```text
backen/mobile/platforms/android/app/build/outputs/apk/release/
```

## Notes

- `npm run prepare:node` copies the backend files into `www/nodejs-project` and installs production dependencies there.
- Runtime data is stored in the mobile app data directory through `MOBILE_APP_DATA_DIR`, so SQLite data and uploads are not written into the APK assets folder.
- The backend currently uses `node:sqlite`. If the embedded Node.js runtime in your installed `nodejs-mobile-cordova` build does not include this module, replace it with a mobile-compatible SQLite package and enable native module builds for the plugin.
