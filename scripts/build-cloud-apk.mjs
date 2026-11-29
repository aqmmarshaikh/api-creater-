import fs from "fs";
import path from "path";
import JSZip from "jszip";

async function buildCloudApk() {
  console.log("==> Requesting CloudAPK compile for com.techyboy.platform...");

  const payload = {
    packageId: "com.techyboy.platform",
    name: "TechyBoy AI Platform",
    launcherName: "TechyBoy",
    appVersion: "1.0.0.0",
    appVersionCode: 1,
    backgroundColor: "#090d16",
    themeColor: "#0f172a",
    navigationColor: "#0f172a",
    host: "techyapi.vercel.app",
    startUrl: "/dashboard",
    display: "standalone",
    iconUrl: "https://techyapi.vercel.app/icons/icon-512x512.png",
    maskableIconUrl: "https://techyapi.vercel.app/icons/maskable-icon-512x512.png",
    webManifestUrl: "https://techyapi.vercel.app/manifest.json",
    fallbackType: "customtabs",
    signingMode: "new",
    splashScreenFadeOutDuration: 300,
    signing: {
      file: null,
      alias: "techyboy",
      fullName: "TechyBoy Team",
      organization: "TechyBoy",
      organizationalUnit: "Engineering",
      countryCode: "US",
      keyPassword: "",
      storePassword: "",
    },
  };

  const startTime = Date.now();
  console.log("Sending POST to https://pwabuilder-cloudapk.azurewebsites.net/generateAppPackage...");
  
  const response = await fetch("https://pwabuilder-cloudapk.azurewebsites.net/generateAppPackage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  console.log(`Response received in ${((Date.now() - startTime) / 1000).toFixed(1)}s! HTTP Status:`, response.status);

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`CloudAPK failed with ${response.status}: ${errorText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const zipBuffer = Buffer.from(arrayBuffer);
  console.log(`Received ZIP package: ${(zipBuffer.length / 1024).toFixed(1)} KB`);

  // Inspect and extract APK from the returned zip package
  const zip = await JSZip.loadAsync(zipBuffer);
  const fileNames = Object.keys(zip.files);
  console.log("Files in CloudAPK package:", fileNames);

  // Find .apk file
  const apkFileName = fileNames.find((f) => f.toLowerCase().endsWith(".apk"));
  if (!apkFileName) {
    throw new Error("No .apk found in CloudAPK output zip!");
  }

  const apkBuffer = await zip.files[apkFileName].async("nodebuffer");
  console.log(`Found APK: ${apkFileName} (${(apkBuffer.length / 1024 / 1024).toFixed(2)} MB)`);

  const rootDir = process.cwd();
  const targetPaths = [
    path.join(rootDir, "public", "downloads", "TechyBoy-AI-Platform.apk"),
    path.join(rootDir, "uptodown-release-package", "android", "TechyBoy-AI-Platform.apk"),
    path.join("C:", "Users", "ammar", "Downloads", "TechyBoy-AI-Platform.apk"),
  ];

  for (const p of targetPaths) {
    const dir = path.dirname(p);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(p, apkBuffer);
    console.log(`[SUCCESS] Installed signed Android APK to: ${p}`);
  }

  return apkBuffer;
}

buildCloudApk().catch((err) => {
  console.error("CloudAPK error:", err.message);
  process.exit(1);
});
