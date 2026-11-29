# Uptodown Developer Publishing Guide: TechyBoy AI Platform
**Official Submission Manual for [Uptodown Developer Zone](https://www.uptodown.dev/)**

---

## 📦 What is Inside This Package?
This release package contains everything you need to launch TechyBoy AI Platform on **Uptodown** for **PC (Windows)**, **Android**, and **iPhone/Web**:

1. `windows-pc/TechyBoy-AI-Platform-Setup.exe` — Native Windows desktop installer.
2. `android/TechyBoy-AI-Platform.apk` — Standalone Android package (`com.techyboy.platform`).
3. `ios-web/IOS_PWA_SPEC.json` — iPhone / iPad Progressive Web App configuration.
4. `store-assets/` — Official Neon Crawler App Icon (`512x512.png`, `192x192.png`, `apple-touch-icon.png`).
5. `UPTODOWN_METADATA.json` — Formatted descriptions, categories, and technical specs.

---

## 🚀 Step-by-Step Publishing on Uptodown.dev

### Step 1: Sign in to Uptodown Developer Portal
1. Open your browser and go to [https://www.uptodown.dev/](https://www.uptodown.dev/).
2. Click **Log In** or **Register** (Creating a developer account is 100% free with no annual fee).
3. Once logged in, click **"Add App"** or **"Publish New App"** in your Developer Console.

---

### Step 2: Upload for Android (.APK)
1. In the platform selector, choose **Android**.
2. Click **Upload File** and select `android/TechyBoy-AI-Platform.apk`.
3. Uptodown's automated parser will automatically extract:
   - **Package Name:** `com.techyboy.platform`
   - **Version:** `1.0.0` (Code 1)
   - **Min Android Version:** 5.0 (API 21)
4. Upload the icon from `store-assets/app-icon-512x512.png`.
5. Copy the App Name, Short Description, and Full Description from `UPTODOWN_METADATA.json`.
6. Select Category: **Development** or **Utilities**.
7. Click **Submit for Review**.

---

### Step 3: Upload for Windows PC (.EXE)
1. On your Uptodown Developer dashboard, click **"Add App"** or add a **Windows** platform variant.
2. Select **Windows**.
3. Click **Upload File** and select `windows-pc/TechyBoy-AI-Platform-Setup.exe`.
4. Uptodown will verify the executable architecture:
   - **Target OS:** Windows 10 / Windows 11 (64-Bit)
   - **File Type:** Portable Native Executable with embedded icon
5. Provide the same metadata (App Name, Description, and Icon) from `UPTODOWN_METADATA.json`.
6. Click **Submit for Review**.

---

### Step 4: Add iPhone / iOS & Web Listing
1. On Uptodown, under **Web / Mobile Web Apps** (or PWA registry):
2. Enter the Live URL: `https://techyapi.vercel.app/dashboard`
3. Enter the Web Manifest URL: `https://techyapi.vercel.app/manifest.json`
4. Upload `store-assets/apple-touch-icon.png` and `app-icon-512x512.png`.
5. Provide the iOS installation steps:
   > *"Open in Safari on iPhone or iPad, tap the Share icon (⎋), then tap 'Add to Home Screen' (⊞). TechyBoy launches full-screen with offline support."*
6. Click **Submit**.

---

## ⏱️ Review & Live Publication
- Uptodown typically reviews submissions within **24 to 48 hours**.
- Once approved, your application will receive an official public store page on Uptodown (e.g. `techyboy.en.uptodown.com`) with direct high-speed download mirrors worldwide.
- You can update your app at any time simply by uploading a new version of the `.exe` or `.apk`.
