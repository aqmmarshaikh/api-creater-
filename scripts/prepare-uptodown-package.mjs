import fs from "fs";
import path from "path";
import JSZip from "jszip";

async function createUptodownPackage() {
  console.log("==> Creating Complete Uptodown Developer Release Package...");

  const rootDir = process.cwd();
  const pkgDir = path.join(rootDir, "uptodown-release-package");

  // Ensure directories exist
  const pcDir = path.join(pkgDir, "windows-pc");
  const androidDir = path.join(pkgDir, "android");
  const iosDir = path.join(pkgDir, "ios-web");
  const assetsDir = path.join(pkgDir, "store-assets");

  [pkgDir, pcDir, androidDir, iosDir, assetsDir].forEach((d) => {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  });

  // 1. Copy Windows PC binary
  const pcSource = path.join(rootDir, "public", "downloads", "TechyBoy-AI-Platform-Setup.exe");
  const pcTarget = path.join(pcDir, "TechyBoy-AI-Platform-Setup.exe");
  if (fs.existsSync(pcSource)) {
    fs.copyFileSync(pcSource, pcTarget);
    console.log(`[OK] Windows PC Setup copied to: ${pcTarget}`);
  } else {
    console.warn(`[WARN] PC Source not found: ${pcSource}`);
  }

  // 2. Copy Android APK binary
  const androidSource = path.join(rootDir, "public", "downloads", "TechyBoy-AI-Platform.apk");
  const androidTarget = path.join(androidDir, "TechyBoy-AI-Platform.apk");
  if (fs.existsSync(androidSource)) {
    fs.copyFileSync(androidSource, androidTarget);
    console.log(`[OK] Android APK copied to: ${androidTarget}`);
  } else {
    console.warn(`[WARN] Android Source not found: ${androidSource}`);
  }

  // 3. Copy Store Assets (Icons, Banners)
  const icon512 = path.join(rootDir, "public", "icons", "icon-512x512.png");
  const icon192 = path.join(rootDir, "public", "icons", "icon-192x192.png");
  const appleIcon = path.join(rootDir, "public", "apple-touch-icon.png");

  if (fs.existsSync(icon512)) {
    fs.copyFileSync(icon512, path.join(assetsDir, "app-icon-512x512.png"));
    fs.copyFileSync(icon512, path.join(pkgDir, "app-icon-512x512.png"));
  }
  if (fs.existsSync(icon192)) {
    fs.copyFileSync(icon192, path.join(assetsDir, "app-icon-192x192.png"));
  }
  if (fs.existsSync(appleIcon)) {
    fs.copyFileSync(appleIcon, path.join(assetsDir, "apple-touch-icon.png"));
  }

  // 4. Create Web / iOS PWA package specification
  const iosPwaInfo = {
    platform: "iOS / Web PWA",
    name: "TechyBoy AI Platform",
    shortName: "TechyBoy",
    startUrl: "https://techyapi.vercel.app/dashboard",
    manifestUrl: "https://techyapi.vercel.app/manifest.json",
    offlineSupport: true,
    displayMode: "standalone",
    viewport: "viewport-fit=cover, width=device-width, initial-scale=1",
    appleTouchIcon: "https://techyapi.vercel.app/apple-touch-icon.png",
    themeColor: "#0f172a",
    backgroundColor: "#090d16",
    instructions: "On iPhone/iPad Safari, tap Share (⎋) -> 'Add to Home Screen' (⊞). The app runs full-screen with offline caching.",
  };
  fs.writeFileSync(path.join(iosDir, "IOS_PWA_SPEC.json"), JSON.stringify(iosPwaInfo, null, 2));

  // 5. Create UPTODOWN_METADATA.json
  const uptodownMetadata = {
    appName: "TechyBoy AI Platform",
    shortName: "TechyBoy",
    packageName: "com.techyboy.platform",
    versionName: "1.0.0",
    versionCode: 1,
    developer: {
      name: "TechyBoy Team",
      contact: "https://github.com/aqmmarshaikh",
      website: "https://techyapi.vercel.app",
      privacyPolicyUrl: "https://techyapi.vercel.app/privacy",
    },
    category: "Development / Utilities",
    license: "Free",
    platformsSupported: ["Windows (x64)", "Android (5.0+)", "iOS / Web PWA"],
    shortDescription:
      "Reverse-engineer single page websites, extract design tokens, test live on localhost, and generate clean Next.js code.",
    fullDescription: `TechyBoy AI Platform is a high-performance developer workspace and reverse-engineering tool built for modern web developers, engineers, and product designers.

Key Features:
• CloneForge AI: Provide any single page URL. CloneForge extracts the exact DOM hierarchy, typography, colors, SVGs, and tokens, synthesizes a complete Next.js 14 codebase, and lets you test it live on localhost or download as a .ZIP.
• Websites Intelligence: Deep-crawls web pages to reveal their UI architecture, fonts, color palettes, and tech stacks.
• API Key Management: Secure 5-slot quota manager with 100-request policies and automated rotation.
• Offline Workspace: Built-in local caching and ServiceWorker support allow you to inspect projects and view blueprints even without an active internet connection.
• Cross-Platform Performance: Native Windows 64-bit desktop application with zero execution timeouts, standalone Android APK, and zero-install iOS Progressive Web App.`,
    technicalSpecs: {
      windows: {
        file: "windows-pc/TechyBoy-AI-Platform-Setup.exe",
        architecture: "x64",
        minOS: "Windows 10 64-bit",
        sizeBytes: fs.existsSync(pcTarget) ? fs.statSync(pcTarget).size : 180736,
      },
      android: {
        file: "android/TechyBoy-AI-Platform.apk",
        packageId: "com.techyboy.platform",
        minSdk: 21,
        targetSdk: 34,
        permissions: ["android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE"],
        sizeBytes: fs.existsSync(androidTarget) ? fs.statSync(androidTarget).size : 614400,
      },
      iosWeb: {
        url: "https://techyapi.vercel.app/dashboard",
        manifest: "https://techyapi.vercel.app/manifest.json",
        display: "standalone",
      },
    },
    tags: [
      "developer-tools",
      "reverse-engineering",
      "cloneforge",
      "web-scraper",
      "nextjs",
      "offline-tools",
      "api-management",
      "code-generator",
    ],
    releaseNotes:
      "Initial launch of TechyBoy AI Platform Universal Edition. Features single-page CloneForge synthesizer, Windows desktop studio with zero cloud timeouts, Android standalone APK, and edge-to-edge iOS mobile support.",
  };

  fs.writeFileSync(
    path.join(pkgDir, "UPTODOWN_METADATA.json"),
    JSON.stringify(uptodownMetadata, null, 2)
  );

  // 6. Create UPTODOWN_PUBLISHING_GUIDE.md
  const guideContent = `# Uptodown Developer Publishing Guide: TechyBoy AI Platform
**Official Submission Manual for [Uptodown Developer Zone](https://www.uptodown.dev/)**

---

## 📦 What is Inside This Package?
This release package contains everything you need to launch TechyBoy AI Platform on **Uptodown** for **PC (Windows)**, **Android**, and **iPhone/Web**:

1. \`windows-pc/TechyBoy-AI-Platform-Setup.exe\` — Native Windows desktop installer.
2. \`android/TechyBoy-AI-Platform.apk\` — Standalone Android package (\`com.techyboy.platform\`).
3. \`ios-web/IOS_PWA_SPEC.json\` — iPhone / iPad Progressive Web App configuration.
4. \`store-assets/\` — Official Neon Crawler App Icon (\`512x512.png\`, \`192x192.png\`, \`apple-touch-icon.png\`).
5. \`UPTODOWN_METADATA.json\` — Formatted descriptions, categories, and technical specs.

---

## 🚀 Step-by-Step Publishing on Uptodown.dev

### Step 1: Sign in to Uptodown Developer Portal
1. Open your browser and go to [https://www.uptodown.dev/](https://www.uptodown.dev/).
2. Click **Log In** or **Register** (Creating a developer account is 100% free with no annual fee).
3. Once logged in, click **"Add App"** or **"Publish New App"** in your Developer Console.

---

### Step 2: Upload for Android (.APK)
1. In the platform selector, choose **Android**.
2. Click **Upload File** and select \`android/TechyBoy-AI-Platform.apk\`.
3. Uptodown's automated parser will automatically extract:
   - **Package Name:** \`com.techyboy.platform\`
   - **Version:** \`1.0.0\` (Code 1)
   - **Min Android Version:** 5.0 (API 21)
4. Upload the icon from \`store-assets/app-icon-512x512.png\`.
5. Copy the App Name, Short Description, and Full Description from \`UPTODOWN_METADATA.json\`.
6. Select Category: **Development** or **Utilities**.
7. Click **Submit for Review**.

---

### Step 3: Upload for Windows PC (.EXE)
1. On your Uptodown Developer dashboard, click **"Add App"** or add a **Windows** platform variant.
2. Select **Windows**.
3. Click **Upload File** and select \`windows-pc/TechyBoy-AI-Platform-Setup.exe\`.
4. Uptodown will verify the executable architecture:
   - **Target OS:** Windows 10 / Windows 11 (64-Bit)
   - **File Type:** Portable Native Executable with embedded icon
5. Provide the same metadata (App Name, Description, and Icon) from \`UPTODOWN_METADATA.json\`.
6. Click **Submit for Review**.

---

### Step 4: Add iPhone / iOS & Web Listing
1. On Uptodown, under **Web / Mobile Web Apps** (or PWA registry):
2. Enter the Live URL: \`https://techyapi.vercel.app/dashboard\`
3. Enter the Web Manifest URL: \`https://techyapi.vercel.app/manifest.json\`
4. Upload \`store-assets/apple-touch-icon.png\` and \`app-icon-512x512.png\`.
5. Provide the iOS installation steps:
   > *"Open in Safari on iPhone or iPad, tap the Share icon (⎋), then tap 'Add to Home Screen' (⊞). TechyBoy launches full-screen with offline support."*
6. Click **Submit**.

---

## ⏱️ Review & Live Publication
- Uptodown typically reviews submissions within **24 to 48 hours**.
- Once approved, your application will receive an official public store page on Uptodown (e.g. \`techyboy.en.uptodown.com\`) with direct high-speed download mirrors worldwide.
- You can update your app at any time simply by uploading a new version of the \`.exe\` or \`.apk\`.
`;

  fs.writeFileSync(path.join(pkgDir, "UPTODOWN_PUBLISHING_GUIDE.md"), guideContent);

  // 7. Zip the entire bundle into public/downloads/TechyBoy-Uptodown-Package.zip
  console.log("==> Zipping bundle into public/downloads/TechyBoy-Uptodown-Package.zip...");
  const zip = new JSZip();

  function addDirToZip(currentPath, zipFolder) {
    const items = fs.readdirSync(currentPath);
    for (const item of items) {
      const fullPath = path.join(currentPath, item);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        const subFolder = zipFolder.folder(item);
        addDirToZip(fullPath, subFolder);
      } else {
        zipFolder.file(item, fs.readFileSync(fullPath));
      }
    }
  }

  addDirToZip(pkgDir, zip);

  const zipBuffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const targetZipPath = path.join(rootDir, "public", "downloads", "TechyBoy-Uptodown-Package.zip");
  fs.writeFileSync(targetZipPath, zipBuffer);
  console.log(`[SUCCESS] Master Uptodown Zip created: ${targetZipPath} (${(zipBuffer.length / 1024).toFixed(1)} KB)`);

  return targetZipPath;
}

createUptodownPackage().catch((err) => {
  console.error("Failed to create Uptodown release package:", err);
  process.exit(1);
});
