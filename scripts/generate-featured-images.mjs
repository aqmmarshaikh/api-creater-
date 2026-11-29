import fs from "fs";
import path from "path";
import { chromium } from "playwright";

async function generateFeaturedImages() {
  console.log("==> Generating 2 Professional 1024x500 Featured Images for Uptodown...");

  const rootDir = process.cwd();
  const iconPath = path.join(rootDir, "public", "icons", "icon-512x512.png");
  const iconBase64 = fs.readFileSync(iconPath).toString("base64");
  const iconDataUri = `data:image/png;base64,${iconBase64}`;

  // Launch Edge browser
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({
    viewport: { width: 1024, height: 500 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // =========================================================================
  // BANNER 1: Cyberpunk Neon Studio
  // =========================================================================
  const htmlBanner1 = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1024px;
      height: 500px;
      overflow: hidden;
      background: #080c16;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
      position: relative;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 50px 65px;
    }
    
    /* Background Glow Effects */
    .ambient-glow-1 {
      position: absolute;
      top: -100px;
      left: 200px;
      width: 450px;
      height: 450px;
      background: radial-gradient(circle, rgba(14, 165, 233, 0.28) 0%, rgba(99, 102, 241, 0.15) 50%, transparent 70%);
      filter: blur(40px);
      z-index: 1;
    }
    .ambient-glow-2 {
      position: absolute;
      bottom: -120px;
      right: 50px;
      width: 500px;
      height: 500px;
      background: radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, rgba(6, 182, 212, 0.12) 50%, transparent 70%);
      filter: blur(50px);
      z-index: 1;
    }

    /* Grid pattern overlay */
    .grid-overlay {
      position: absolute;
      inset: 0;
      background-image: 
        linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
      background-size: 32px 32px;
      z-index: 2;
    }

    .content-left {
      position: relative;
      z-index: 10;
      max-width: 580px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .badge-top {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: rgba(14, 165, 233, 0.12);
      border: 1px solid rgba(14, 165, 233, 0.4);
      padding: 6px 14px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #38bdf8;
      width: fit-content;
      box-shadow: 0 0 15px rgba(14, 165, 233, 0.2);
    }
    .badge-top .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #38bdf8;
      box-shadow: 0 0 8px #38bdf8;
    }

    h1 {
      font-size: 44px;
      font-weight: 900;
      letter-spacing: -0.03em;
      line-height: 1.05;
      background: linear-gradient(135deg, #ffffff 40%, #93c5fd 80%, #38bdf8 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    p.subtitle {
      font-size: 16px;
      line-height: 1.45;
      color: #94a3b8;
      font-weight: 450;
      max-width: 520px;
    }

    .pills-container {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 6px;
    }

    .pill {
      background: rgba(30, 41, 59, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 7px 13px;
      border-radius: 10px;
      font-size: 12px;
      font-weight: 600;
      color: #e2e8f0;
      display: flex;
      align-items: center;
      gap: 6px;
      backdrop-filter: blur(10px);
    }
    .pill.highlight {
      background: rgba(16, 185, 129, 0.12);
      border-color: rgba(16, 185, 129, 0.4);
      color: #34d399;
    }

    .platform-strip {
      display: flex;
      align-items: center;
      gap: 16px;
      font-size: 11px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-top: 4px;
    }
    .platform-strip span { color: #cbd5e1; }

    /* Right Logo Card */
    .content-right {
      position: relative;
      z-index: 10;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }

    .logo-card-wrap {
      position: relative;
      padding: 16px;
      border-radius: 36px;
      background: linear-gradient(145deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.95));
      border: 1px solid rgba(56, 189, 248, 0.35);
      box-shadow: 
        0 20px 50px rgba(0, 0, 0, 0.7),
        0 0 60px rgba(14, 165, 233, 0.25),
        inset 0 1px 1px rgba(255, 255, 255, 0.15);
    }

    .logo-img {
      width: 250px;
      height: 250px;
      object-fit: contain;
      border-radius: 26px;
      display: block;
      filter: drop-shadow(0 10px 20px rgba(0, 0, 0, 0.5));
    }

    .logo-tag {
      margin-top: 14px;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #38bdf8;
      text-shadow: 0 0 12px rgba(56, 189, 248, 0.6);
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="grid-overlay"></div>
  <div class="ambient-glow-1"></div>
  <div class="ambient-glow-2"></div>

  <div class="content-left">
    <div class="badge-top">
      <div class="dot"></div>
      <span>Universal Developer Studio • v1.0</span>
    </div>

    <h1>TechyBoy AI Platform</h1>

    <p class="subtitle">
      High-performance reverse-engineering, single-page website replicator, and 5-slot secure API quota infrastructure.
    </p>

    <div class="pills-container">
      <div class="pill highlight">⚡ CloneForge AI Synthesizer</div>
      <div class="pill">📦 Ready-to-Run Next.js 14 .ZIP</div>
      <div class="pill">💾 100% Offline Workspace</div>
      <div class="pill">🛡️ Zero Execution Timeouts</div>
    </div>

    <div class="platform-strip">
      Available on: <span>Windows 64-Bit</span> • <span>Android APK</span> • <span>iOS WebApp</span>
    </div>
  </div>

  <div class="content-right">
    <div class="logo-card-wrap">
      <img src="${iconDataUri}" alt="Logo" class="logo-img" />
    </div>
    <div class="logo-tag">Neon Crawler Engine</div>
  </div>
</body>
</html>`;

  await page.setContent(htmlBanner1);
  await page.waitForTimeout(300);

  const banner1Path = path.join(rootDir, "uptodown-release-package", "store-assets", "featured-image-1.png");
  await page.screenshot({ path: banner1Path, clip: { x: 0, y: 0, width: 1024, height: 500 } });
  console.log(`[OK] Featured Image 1 generated: ${banner1Path}`);

  // =========================================================================
  // BANNER 2: Pro Developer Matrix (Split Studio & Mockup)
  // =========================================================================
  const htmlBanner2 = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1024px;
      height: 500px;
      overflow: hidden;
      background: #090e17;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
      position: relative;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 44px 56px;
    }

    .glow-cyan {
      position: absolute;
      top: -120px;
      right: 250px;
      width: 480px;
      height: 480px;
      background: radial-gradient(circle, rgba(6, 182, 212, 0.22) 0%, transparent 65%);
      filter: blur(45px);
    }
    .glow-emerald {
      position: absolute;
      bottom: -100px;
      left: 100px;
      width: 400px;
      height: 400px;
      background: radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, transparent 65%);
      filter: blur(40px);
    }

    .matrix-dots {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px);
      background-size: 24px 24px;
      opacity: 0.6;
    }

    .left-col {
      position: relative;
      z-index: 10;
      max-width: 500px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .brand-row {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .mini-logo {
      width: 58px;
      height: 58px;
      border-radius: 14px;
      box-shadow: 0 0 25px rgba(6, 182, 212, 0.4);
      border: 1px solid rgba(6, 182, 212, 0.5);
    }
    .brand-title-wrap h2 {
      font-size: 24px;
      font-weight: 900;
      color: #f8fafc;
      letter-spacing: -0.02em;
    }
    .brand-title-wrap span {
      font-size: 11px;
      font-mono: monospace;
      color: #10b981;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .hero-heading {
      font-size: 38px;
      font-weight: 900;
      line-height: 1.1;
      letter-spacing: -0.03em;
      background: linear-gradient(135deg, #ffffff 30%, #a7f3d0 70%, #34d399 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .hero-desc {
      font-size: 14px;
      line-height: 1.5;
      color: #94a3b8;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-top: 4px;
    }
    .stat-card {
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 10px 12px;
      border-radius: 12px;
    }
    .stat-val {
      font-size: 18px;
      font-weight: 800;
      color: #38bdf8;
      font-family: ui-monospace, SFMono-Regular, monospace;
    }
    .stat-label {
      font-size: 10px;
      color: #64748b;
      font-weight: 600;
      text-transform: uppercase;
      margin-top: 2px;
    }

    /* Right Mockup Terminal */
    .right-col {
      position: relative;
      z-index: 10;
      width: 400px;
    }

    .mockup-window {
      background: #0f172a;
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 18px;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.7), 0 0 35px rgba(6, 182, 212, 0.15);
      overflow: hidden;
    }
    .window-header {
      background: #1e293b;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      gap: 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    .circle { width: 10px; height: 10px; border-radius: 50%; }
    .c-red { background: #ef4444; }
    .c-yellow { background: #eab308; }
    .c-green { background: #22c55e; }
    .header-title {
      font-size: 11px;
      color: #94a3b8;
      font-family: ui-monospace, monospace;
      margin-left: 6px;
    }

    .window-body {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      font-family: ui-monospace, monospace;
      font-size: 12px;
    }
    .code-line {
      color: #38bdf8;
    }
    .code-line .dim { color: #64748b; }
    .code-line .green { color: #34d399; }
    .code-line .yellow { color: #fbbf24; }

    .token-preview-box {
      background: rgba(0, 0, 0, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 10px;
      padding: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .color-swatch {
      display: flex;
      gap: 6px;
    }
    .dot-color { width: 16px; height: 16px; border-radius: 4px; }

    .download-pill {
      background: linear-gradient(135deg, #2563eb, #3b82f6);
      color: #fff;
      font-weight: 700;
      font-size: 11px;
      padding: 8px 14px;
      border-radius: 8px;
      text-align: center;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.4);
    }
  </style>
</head>
<body>
  <div class="matrix-dots"></div>
  <div class="glow-cyan"></div>
  <div class="glow-emerald"></div>

  <div class="left-col">
    <div class="brand-row">
      <img src="${iconDataUri}" alt="Logo" class="mini-logo" />
      <div class="brand-title-wrap">
        <h2>TechyBoy AI Studio</h2>
        <span>CloneForge • Web Intelligence</span>
      </div>
    </div>

    <div class="hero-heading">
      Replicate Any Page.<br>Synthesize Clean Next.js.
    </div>

    <p class="hero-desc">
      Instant extraction of design tokens, typography, SVGs, and DOM hierarchy. Test live in your local sandbox or export ready-to-run code.
    </p>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-val">100%</div>
        <div class="stat-label">Full Offline</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">0s</div>
        <div class="stat-label">Timeout Limit</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">5-Slot</div>
        <div class="stat-label">API Quotas</div>
      </div>
    </div>
  </div>

  <div class="right-col">
    <div class="mockup-window">
      <div class="window-header">
        <div class="circle c-red"></div>
        <div class="circle c-yellow"></div>
        <div class="circle c-green"></div>
        <span class="header-title">cloneforge-engine ~ synthesis.ts</span>
      </div>
      <div class="window-body">
        <div class="code-line"><span class="dim">$</span> cloneforge --target <span class="green">https://example.com</span></div>
        <div class="code-line"><span class="yellow">✓</span> Extracted 14 Colors & Tokens</div>
        <div class="code-line"><span class="yellow">✓</span> Synthesized 13 Next.js Files</div>
        
        <div class="token-preview-box">
          <span style="color: #94a3b8; font-size: 11px;">Palette:</span>
          <div class="color-swatch">
            <div class="dot-color" style="background: #38bdf8;"></div>
            <div class="dot-color" style="background: #10b981;"></div>
            <div class="dot-color" style="background: #f59e0b;"></div>
            <div class="dot-color" style="background: #6366f1;"></div>
          </div>
        </div>

        <div class="download-pill">
          ⬇ Exported to VS Code & .ZIP
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  await page.setContent(htmlBanner2);
  await page.waitForTimeout(300);

  const banner2Path = path.join(rootDir, "uptodown-release-package", "store-assets", "featured-image-2.png");
  await page.screenshot({ path: banner2Path, clip: { x: 0, y: 0, width: 1024, height: 500 } });
  console.log(`[OK] Featured Image 2 generated: ${banner2Path}`);

  await browser.close();

  // Also copy both banners to public/downloads/ and user's Downloads folder for instant access
  const publicDir = path.join(rootDir, "public", "downloads");
  if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

  fs.copyFileSync(banner1Path, path.join(publicDir, "featured-image-1.png"));
  fs.copyFileSync(banner2Path, path.join(publicDir, "featured-image-2.png"));

  const userDownloadsDir = path.join("C:", "Users", "ammar", "Downloads");
  if (fs.existsSync(userDownloadsDir)) {
    fs.copyFileSync(banner1Path, path.join(userDownloadsDir, "TechyBoy-Featured-Image-1.png"));
    fs.copyFileSync(banner2Path, path.join(userDownloadsDir, "TechyBoy-Featured-Image-2.png"));
    console.log(`[OK] Both banners also copied to your PC Downloads folder: ${userDownloadsDir}`);
  }

  console.log("==> Both 1024x500 Featured Images created successfully!");
}

generateFeaturedImages().catch((err) => {
  console.error("Failed to generate featured images:", err);
  process.exit(1);
});
