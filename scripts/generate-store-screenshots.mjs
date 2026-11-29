import fs from "fs";
import path from "path";
import { chromium } from "playwright";

async function generateStoreScreenshots() {
  console.log("==> Generating 4 Professional Store Screenshots (1920x1080) for Uptodown...");

  const rootDir = process.cwd();
  const iconPath = path.join(rootDir, "public", "icons", "icon-512x512.png");
  const iconBase64 = fs.readFileSync(iconPath).toString("base64");
  const iconDataUri = `data:image/png;base64,${iconBase64}`;

  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // Common styles
  const baseStyle = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1920px;
      height: 1080px;
      overflow: hidden;
      background: #060913;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
      position: relative;
      color: #f1f5f9;
      display: flex;
      flex-direction: column;
      padding: 40px 60px;
    }
    .grid-bg {
      position: absolute;
      inset: 0;
      background-image: 
        linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
      background-size: 40px 40px;
      z-index: 1;
    }
    .ambient-glow {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      z-index: 1;
      pointer-events: none;
    }
    .header-bar {
      position: relative;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 28px;
    }
    .brand-section {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .brand-logo {
      width: 56px;
      height: 56px;
      border-radius: 14px;
      border: 1px solid rgba(56, 189, 248, 0.4);
      box-shadow: 0 0 25px rgba(56, 189, 248, 0.35);
    }
    .brand-text h1 {
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.5px;
      background: linear-gradient(135deg, #ffffff 30%, #38bdf8 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .brand-text p {
      font-size: 13px;
      color: #94a3b8;
    }
    .feature-badge {
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 9999px;
      padding: 10px 24px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    }
    .badge-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 10px #10b981;
    }
    .badge-text {
      font-size: 15px;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }
    .headline-wrap {
      position: relative;
      z-index: 10;
      margin-bottom: 28px;
    }
    .headline-wrap h2 {
      font-size: 38px;
      font-weight: 900;
      letter-spacing: -1px;
      line-height: 1.15;
    }
    .headline-wrap p {
      font-size: 17px;
      color: #94a3b8;
      margin-top: 6px;
    }
    .mockup-window {
      position: relative;
      z-index: 10;
      flex: 1;
      background: rgba(13, 19, 36, 0.95);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 18px;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(56, 189, 248, 0.2);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .window-titlebar {
      height: 44px;
      background: rgba(10, 15, 30, 0.95);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      padding: 0 18px;
      gap: 12px;
    }
    .win-buttons {
      display: flex;
      gap: 8px;
    }
    .win-btn {
      width: 12px;
      height: 12px;
      border-radius: 50%;
    }
    .btn-red { background: #ef4444; }
    .btn-yellow { background: #f59e0b; }
    .btn-green { background: #10b981; }
    .win-url-bar {
      flex: 1;
      max-width: 580px;
      background: rgba(255, 255, 255, 0.06);
      border-radius: 8px;
      height: 28px;
      display: flex;
      align-items: center;
      padding: 0 14px;
      font-size: 12px;
      color: #94a3b8;
      font-family: monospace;
      gap: 8px;
    }
    .window-content {
      flex: 1;
      display: flex;
      padding: 24px;
      gap: 24px;
      overflow: hidden;
    }
  `;

  // =========================================================================
  // SCREENSHOT 1: CloneForge AI Studio
  // =========================================================================
  const html1 = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    ${baseStyle}
  </style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="ambient-glow" style="top: -100px; left: 15%; width: 600px; height: 600px; background: radial-gradient(circle, rgba(56, 189, 248, 0.18) 0%, transparent 70%);"></div>
  <div class="ambient-glow" style="bottom: -150px; right: 10%; width: 700px; height: 700px; background: radial-gradient(circle, rgba(99, 102, 241, 0.16) 0%, transparent 70%);"></div>

  <div class="header-bar">
    <div class="brand-section">
      <img src="${iconDataUri}" class="brand-logo" alt="Logo" />
      <div class="brand-text">
        <h1>TechyBoy AI Platform</h1>
        <p>Universal Developer Studio & Reverse Engineering</p>
      </div>
    </div>
    <div class="feature-badge">
      <div class="badge-dot"></div>
      <div class="badge-text">CloneForge AI Synthesizer</div>
    </div>
  </div>

  <div class="headline-wrap">
    <h2>Reverse-Engineer Any Website into Next.js 14 Code</h2>
    <p>Extract full DOM hierarchy, color tokens, typography, and SVG assets in seconds with live localhost testing.</p>
  </div>

  <div class="mockup-window">
    <div class="window-titlebar">
      <div class="win-buttons">
        <div class="win-btn btn-red"></div>
        <div class="win-btn btn-yellow"></div>
        <div class="win-btn btn-green"></div>
      </div>
      <div class="win-url-bar">
        <span style="color:#10b981;">🔒</span>
        <span>https://techyapi.vercel.app/dashboard/clone-forge</span>
      </div>
      <div style="margin-left:auto; font-size:12px; color:#38bdf8; font-weight:600;">CloneForge Studio v1.0.0</div>
    </div>
    <div class="window-content">
      <!-- Left Panel: Input & Options -->
      <div style="width: 440px; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px; display:flex; flex-direction:column; gap:16px;">
        <div style="font-size:14px; font-weight:700; color:#38bdf8; text-transform:uppercase; letter-spacing:0.5px;">Target Web Page</div>
        <div style="background: rgba(0,0,0,0.4); border: 1px solid #38bdf8; border-radius: 8px; padding: 12px 14px; font-family: monospace; font-size: 13px; color: #fff; display: flex; align-items:center; justify-content:space-between;">
          <span>https://linear.app/features</span>
          <span style="background:rgba(16,185,129,0.2); color:#10b981; font-size:11px; padding:2px 8px; border-radius:4px;">Ready</span>
        </div>
        
        <div style="display:flex; flex-direction:column; gap:10px;">
          <div style="font-size:13px; font-weight:600; color:#94a3b8;">Synthesizer Pipeline:</div>
          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:10px 14px; border-radius:8px; display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:13px;">Tailwind CSS v4 Classes</span>
            <span style="color:#10b981; font-weight:bold;">✓ Active</span>
          </div>
          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:10px 14px; border-radius:8px; display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:13px;">TypeScript Component Model</span>
            <span style="color:#10b981; font-weight:bold;">✓ Extracted</span>
          </div>
          <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:10px 14px; border-radius:8px; display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:13px;">Design Tokens & SVG Assets</span>
            <span style="color:#10b981; font-weight:bold;">✓ 42 Assets</span>
          </div>
        </div>

        <div style="margin-top:auto; display:flex; gap:12px;">
          <div style="flex:1; background: linear-gradient(135deg, #0ea5e9, #38bdf8); color:#000; font-weight:800; font-size:13px; padding:12px; border-radius:8px; text-align:center; box-shadow:0 0 15px rgba(56,189,248,0.4);">Synthesize App</div>
          <div style="background: rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.15); color:#fff; font-weight:600; font-size:13px; padding:12px 18px; border-radius:8px; text-align:center;">Download .ZIP</div>
        </div>
      </div>

      <!-- Right Panel: Synthesized Code & Live Output -->
      <div style="flex: 1; background: #0a0e1a; border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; display:flex; flex-direction:column; overflow:hidden;">
        <div style="height:38px; background: rgba(0,0,0,0.5); border-bottom:1px solid rgba(255,255,255,0.08); display:flex; align-items:center; padding:0 16px; gap:16px;">
          <div style="font-size:12px; color:#38bdf8; font-weight:bold; border-bottom:2px solid #38bdf8; padding:8px 0;">page.tsx (Synthesized Next.js)</div>
          <div style="font-size:12px; color:#64748b; font-weight:500;">tailwind.config.ts</div>
          <div style="font-size:12px; color:#64748b; font-weight:500;">tokens.json</div>
          <div style="margin-left:auto; display:flex; gap:8px;">
            <span style="background:rgba(16,185,129,0.15); color:#10b981; font-size:11px; padding:2px 8px; border-radius:4px; font-weight:600;">Status: 200 OK</span>
          </div>
        </div>
        <div style="flex:1; padding:18px 24px; font-family: 'Fira Code', 'Consolas', monospace; font-size: 13px; line-height: 1.6; color: #cbd5e1; overflow:hidden;">
          <p><span style="color:#ec4899;">import</span> React <span style="color:#ec4899;">from</span> <span style="color:#a5b4fc;">"react"</span>;</p>
          <p><span style="color:#ec4899;">import</span> { motion } <span style="color:#ec4899;">from</span> <span style="color:#a5b4fc;">"framer-motion"</span>;</p>
          <p><span style="color:#64748b;">// Synthesized single-page component extracted by TechyBoy CloneForge</span></p>
          <p><span style="color:#ec4899;">export default function</span> <span style="color:#38bdf8;">LandingPage</span>() {</p>
          <p style="padding-left: 20px;"><span style="color:#ec4899;">return</span> (</p>
          <p style="padding-left: 40px;"><span style="color:#38bdf8;">&lt;main</span> <span style="color:#f59e0b;">className</span>=<span style="color:#a5b4fc;">"min-h-screen bg-neutral-950 text-white font-sans selection:bg-cyan-500/30"</span><span style="color:#38bdf8;">&gt;</span></p>
          <p style="padding-left: 60px;"><span style="color:#38bdf8;">&lt;header</span> <span style="color:#f59e0b;">className</span>=<span style="color:#a5b4fc;">"fixed top-0 w-full backdrop-blur-md border-b border-white/10 z-50 flex items-center justify-between px-8 py-4"</span><span style="color:#38bdf8;">&gt;</span></p>
          <p style="padding-left: 80px;"><span style="color:#38bdf8;">&lt;h1</span> <span style="color:#f59e0b;">className</span>=<span style="color:#a5b4fc;">"text-xl font-bold tracking-tight bg-gradient-to-r from-white to-sky-400 bg-clip-text text-transparent"</span><span style="color:#38bdf8;">&gt;</span>Linear Features<span style="color:#38bdf8;">&lt;/h1&gt;</span></p>
          <p style="padding-left: 80px;"><span style="color:#38bdf8;">&lt;nav</span> <span style="color:#f59e0b;">className</span>=<span style="color:#a5b4fc;">"flex items-center gap-6 text-sm text-neutral-400"</span><span style="color:#38bdf8;">&gt;</span></p>
          <p style="padding-left: 100px;"><span style="color:#38bdf8;">&lt;a</span> <span style="color:#f59e0b;">href</span>=<span style="color:#a5b4fc;">"#method"</span> <span style="color:#f59e0b;">className</span>=<span style="color:#a5b4fc;">"hover:text-white transition-colors"</span><span style="color:#38bdf8;">&gt;</span>Method<span style="color:#38bdf8;">&lt;/a&gt;</span></p>
          <p style="padding-left: 80px;"><span style="color:#38bdf8;">&lt;/nav&gt;</span></p>
          <p style="padding-left: 60px;"><span style="color:#38bdf8;">&lt;/header&gt;</span></p>
          <p style="padding-left: 40px;"><span style="color:#38bdf8;">&lt;/main&gt;</span></p>
          <p style="padding-left: 20px;">);</p>
          <p>}</p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  // =========================================================================
  // SCREENSHOT 2: Analytics & Developer Dashboard
  // =========================================================================
  const html2 = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    ${baseStyle}
  </style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="ambient-glow" style="top: -120px; right: 20%; width: 650px; height: 650px; background: radial-gradient(circle, rgba(16, 185, 129, 0.16) 0%, transparent 70%);"></div>

  <div class="header-bar">
    <div class="brand-section">
      <img src="${iconDataUri}" class="brand-logo" alt="Logo" />
      <div class="brand-text">
        <h1>TechyBoy AI Platform</h1>
        <p>Developer Analytics & Rate Limiting Engine</p>
      </div>
    </div>
    <div class="feature-badge">
      <div class="badge-dot"></div>
      <div class="badge-text">Developer Overview</div>
    </div>
  </div>

  <div class="headline-wrap">
    <h2>Mission Control for Web Crawls, APIs & Performance</h2>
    <p>Monitor real-time requests, manage token quotas, and track response latencies across all registered endpoints.</p>
  </div>

  <div class="mockup-window">
    <div class="window-titlebar">
      <div class="win-buttons">
        <div class="win-btn btn-red"></div>
        <div class="win-btn btn-yellow"></div>
        <div class="win-btn btn-green"></div>
      </div>
      <div class="win-url-bar">
        <span style="color:#10b981;">🔒</span>
        <span>https://techyapi.vercel.app/dashboard</span>
      </div>
      <div style="margin-left:auto; font-size:12px; color:#10b981; font-weight:600;">System Online • Latency 24ms</div>
    </div>
    <div class="window-content" style="flex-direction:column; gap:20px;">
      <!-- Stats Cards Row -->
      <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:16px;">
        <div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 18px;">
          <div style="font-size:12px; color:#94a3b8; font-weight:600; text-transform:uppercase;">Active APIs</div>
          <div style="font-size:32px; font-weight:800; color:#38bdf8; margin:6px 0;">12 / 12</div>
          <div style="font-size:12px; color:#10b981;">↑ 100% Operational</div>
        </div>
        <div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 18px;">
          <div style="font-size:12px; color:#94a3b8; font-weight:600; text-transform:uppercase;">Crawled Websites</div>
          <div style="font-size:32px; font-weight:800; color:#f8fafc; margin:6px 0;">1,489</div>
          <div style="font-size:12px; color:#38bdf8;">+182 this week</div>
        </div>
        <div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 18px;">
          <div style="font-size:12px; color:#94a3b8; font-weight:600; text-transform:uppercase;">Avg Synthesis Time</div>
          <div style="font-size:32px; font-weight:800; color:#10b981; margin:6px 0;">1.24s</div>
          <div style="font-size:12px; color:#10b981;">⚡ Ultra Fast AST</div>
        </div>
        <div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 18px;">
          <div style="font-size:12px; color:#94a3b8; font-weight:600; text-transform:uppercase;">API Quota Health</div>
          <div style="font-size:32px; font-weight:800; color:#a855f7; margin:6px 0;">98.4%</div>
          <div style="font-size:12px; color:#a855f7;">5-Slot Guard Active</div>
        </div>
      </div>

      <!-- Main Activity Area -->
      <div style="flex:1; display:flex; gap:20px;">
        <!-- Left: Activity Stream -->
        <div style="flex:2; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px; display:flex; flex-direction:column;">
          <div style="font-size:14px; font-weight:700; color:#f8fafc; margin-bottom:14px;">Recent Synthesized Blueprints</div>
          <div style="display:flex; flex-direction:column; gap:10px; font-size:13px;">
            <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 14px; background:rgba(0,0,0,0.3); border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
              <div><span style="font-weight:700; color:#fff;">Linear App Homepage</span> <span style="color:#64748b; font-size:11px;">linear.app</span></div>
              <div style="display:flex; gap:12px; align-items:center;">
                <span style="color:#38bdf8; font-family:monospace;">Next.js 14 + Tailwind</span>
                <span style="background:rgba(16,185,129,0.2); color:#10b981; padding:2px 8px; border-radius:4px; font-size:11px;">Downloaded</span>
              </div>
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 14px; background:rgba(0,0,0,0.3); border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
              <div><span style="font-weight:700; color:#fff;">Supabase Auth Docs</span> <span style="color:#64748b; font-size:11px;">supabase.com</span></div>
              <div style="display:flex; gap:12px; align-items:center;">
                <span style="color:#38bdf8; font-family:monospace;">React Components</span>
                <span style="background:rgba(56,189,248,0.2); color:#38bdf8; padding:2px 8px; border-radius:4px; font-size:11px;">Cached</span>
              </div>
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 14px; background:rgba(0,0,0,0.3); border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
              <div><span style="font-weight:700; color:#fff;">Vercel Pricing Table</span> <span style="color:#64748b; font-size:11px;">vercel.com/pricing</span></div>
              <div style="display:flex; gap:12px; align-items:center;">
                <span style="color:#38bdf8; font-family:monospace;">Design Tokens Exported</span>
                <span style="background:rgba(168,85,247,0.2); color:#c084fc; padding:2px 8px; border-radius:4px; font-size:11px;">Inspected</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Right: Status / Quotas -->
        <div style="flex:1; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px; display:flex; flex-direction:column; gap:14px;">
          <div style="font-size:14px; font-weight:700; color:#f8fafc;">Rate Limit Policies</div>
          <div style="background:rgba(0,0,0,0.3); padding:12px; border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
            <div style="display:flex; justify-content:space-between; font-size:12px; color:#94a3b8; margin-bottom:6px;">
              <span>Public Crawl Gateway</span>
              <span style="color:#10b981;">100 / 100 req</span>
            </div>
            <div style="height:6px; background:rgba(255,255,255,0.1); border-radius:999px; overflow:hidden;">
              <div style="width:78%; height:100%; background:#10b981;"></div>
            </div>
          </div>
          <div style="background:rgba(0,0,0,0.3); padding:12px; border-radius:8px; border:1px solid rgba(255,255,255,0.05);">
            <div style="display:flex; justify-content:space-between; font-size:12px; color:#94a3b8; margin-bottom:6px;">
              <span>CloneForge Engine</span>
              <span style="color:#38bdf8;">Active</span>
            </div>
            <div style="height:6px; background:rgba(255,255,255,0.1); border-radius:999px; overflow:hidden;">
              <div style="width:92%; height:100%; background:#38bdf8;"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  // =========================================================================
  // SCREENSHOT 3: Website Intelligence & Design Tokens
  // =========================================================================
  const html3 = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    ${baseStyle}
  </style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="ambient-glow" style="top: -100px; left: 35%; width: 600px; height: 600px; background: radial-gradient(circle, rgba(168, 85, 247, 0.2) 0%, transparent 70%);"></div>

  <div class="header-bar">
    <div class="brand-section">
      <img src="${iconDataUri}" class="brand-logo" alt="Logo" />
      <div class="brand-text">
        <h1>TechyBoy AI Platform</h1>
        <p>Design System Extraction & Asset Intelligence</p>
      </div>
    </div>
    <div class="feature-badge">
      <div class="badge-dot" style="background:#a855f7; box-shadow:0 0 10px #a855f7;"></div>
      <div class="badge-text" style="color:#c084fc;">Token Inspector</div>
    </div>
  </div>

  <div class="headline-wrap">
    <h2>Extract Exact Palettes, Fonts & Design Tokens</h2>
    <p>Analyze any modern web UI to retrieve typography scales, CSS variables, and SVGs ready for your component library.</p>
  </div>

  <div class="mockup-window">
    <div class="window-titlebar">
      <div class="win-buttons">
        <div class="win-btn btn-red"></div>
        <div class="win-btn btn-yellow"></div>
        <div class="win-btn btn-green"></div>
      </div>
      <div class="win-url-bar">
        <span style="color:#10b981;">🔒</span>
        <span>https://techyapi.vercel.app/dashboard/websites</span>
      </div>
      <div style="margin-left:auto; font-size:12px; color:#c084fc; font-weight:600;">Tokens Detected: 48 Values</div>
    </div>
    <div class="window-content" style="flex-direction:column; gap:20px;">
      <!-- Color Tokens Grid -->
      <div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px;">
        <div style="font-size:14px; font-weight:700; color:#38bdf8; text-transform:uppercase; margin-bottom:14px;">Extracted Color Palette</div>
        <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:14px;">
          <div style="background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px;">
            <div style="height:44px; background:#0f172a; border-radius:6px; border:1px solid rgba(255,255,255,0.1); margin-bottom:8px;"></div>
            <div style="font-size:11px; font-weight:bold;">bg-slate-900</div>
            <div style="font-size:10px; color:#94a3b8; font-family:monospace;">#0f172a</div>
          </div>
          <div style="background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px;">
            <div style="height:44px; background:#0ea5e9; border-radius:6px; margin-bottom:8px;"></div>
            <div style="font-size:11px; font-weight:bold;">primary-cyan</div>
            <div style="font-size:10px; color:#94a3b8; font-family:monospace;">#0ea5e9</div>
          </div>
          <div style="background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px;">
            <div style="height:44px; background:#6366f1; border-radius:6px; margin-bottom:8px;"></div>
            <div style="font-size:11px; font-weight:bold;">accent-indigo</div>
            <div style="font-size:10px; color:#94a3b8; font-family:monospace;">#6366f1</div>
          </div>
          <div style="background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px;">
            <div style="height:44px; background:#10b981; border-radius:6px; margin-bottom:8px;"></div>
            <div style="font-size:11px; font-weight:bold;">success-emerald</div>
            <div style="font-size:10px; color:#94a3b8; font-family:monospace;">#10b981</div>
          </div>
          <div style="background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px;">
            <div style="height:44px; background:#f43f5e; border-radius:6px; margin-bottom:8px;"></div>
            <div style="font-size:11px; font-weight:bold;">danger-rose</div>
            <div style="font-size:10px; color:#94a3b8; font-family:monospace;">#f43f5e</div>
          </div>
          <div style="background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.06); border-radius:8px; padding:10px;">
            <div style="height:44px; background:#f8fafc; border-radius:6px; margin-bottom:8px;"></div>
            <div style="font-size:11px; font-weight:bold; color:#000;">text-slate-50</div>
            <div style="font-size:10px; color:#94a3b8; font-family:monospace;">#f8fafc</div>
          </div>
        </div>
      </div>

      <!-- Typography & Font Stack -->
      <div style="flex:1; display:flex; gap:20px;">
        <div style="flex:1; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px;">
          <div style="font-size:14px; font-weight:700; color:#c084fc; text-transform:uppercase; margin-bottom:12px;">Detected Typography</div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div style="border-bottom:1px solid rgba(255,255,255,0.06); padding-bottom:10px;">
              <div style="font-size:24px; font-weight:800; color:#fff;">Inter Variable, sans-serif</div>
              <div style="font-size:12px; color:#94a3b8;">Heading 1 (36px / 700 / letter-spacing -1px)</div>
            </div>
            <div>
              <div style="font-size:15px; color:#cbd5e1;">JetBrains Mono, monospace</div>
              <div style="font-size:12px; color:#94a3b8;">Code blocks & Token IDs (13px / 400)</div>
            </div>
          </div>
        </div>

        <div style="flex:1; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px; padding: 20px;">
          <div style="font-size:14px; font-weight:700; color:#38bdf8; text-transform:uppercase; margin-bottom:12px;">Export Tokens</div>
          <div style="font-size:13px; color:#94a3b8; line-height:1.6; margin-bottom:14px;">Directly export design tokens in Tailwind CSS theme format, CSS variables, or Figma token JSON.</div>
          <div style="display:flex; gap:10px;">
            <span style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.3); padding:8px 14px; border-radius:6px; font-size:12px; font-weight:600;">tailwind.config.ts</span>
            <span style="background:rgba(168,85,247,0.15); color:#c084fc; border:1px solid rgba(168,85,247,0.3); padding:8px 14px; border-radius:6px; font-size:12px; font-weight:600;">tokens.json</span>
            <span style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.3); padding:8px 14px; border-radius:6px; font-size:12px; font-weight:600;">globals.css</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  // =========================================================================
  // SCREENSHOT 4: Universal Multi-Platform Experience
  // =========================================================================
  const html4 = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    ${baseStyle}
  </style>
</head>
<body>
  <div class="grid-bg"></div>
  <div class="ambient-glow" style="bottom: -120px; left: 10%; width: 700px; height: 700px; background: radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, transparent 70%);"></div>

  <div class="header-bar">
    <div class="brand-section">
      <img src="${iconDataUri}" class="brand-logo" alt="Logo" />
      <div class="brand-text">
        <h1>TechyBoy AI Platform</h1>
        <p>Universal Architecture: Windows, Android & iOS</p>
      </div>
    </div>
    <div class="feature-badge">
      <div class="badge-dot"></div>
      <div class="badge-text">Universal Ecosystem</div>
    </div>
  </div>

  <div class="headline-wrap">
    <h2>Run Anywhere: Native Desktop, Android APK & iOS Web</h2>
    <p>Zero cloud timeouts on Windows desktop, offline-capable Android APK package, and edge-to-edge iOS PWA.</p>
  </div>

  <div class="mockup-window">
    <div class="window-titlebar">
      <div class="win-buttons">
        <div class="win-btn btn-red"></div>
        <div class="win-btn btn-yellow"></div>
        <div class="win-btn btn-green"></div>
      </div>
      <div class="win-url-bar">
        <span style="color:#10b981;">🔒</span>
        <span>techyboy-platform://client/universal-hub</span>
      </div>
      <div style="margin-left:auto; font-size:12px; color:#38bdf8; font-weight:600;">Uptodown Developer Edition</div>
    </div>
    <div class="window-content" style="gap:24px;">
      <!-- Card 1: Windows Desktop -->
      <div style="flex:1; background:rgba(15,23,42,0.85); border:1px solid rgba(56,189,248,0.3); border-radius:14px; padding:24px; display:flex; flex-direction:column; align-items:center; text-align:center;">
        <div style="width:64px; height:64px; background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.3); border-radius:16px; display:flex; align-items:center; justify-content:center; font-size:28px; margin-bottom:16px;">
          💻
        </div>
        <div style="font-size:20px; font-weight:800; color:#fff; margin-bottom:6px;">Windows Desktop (x64)</div>
        <div style="font-size:13px; color:#94a3b8; line-height:1.5; margin-bottom:18px;">Standalone PC client with native PowerShell AST, zero cloud timeouts, and local project export.</div>
        <div style="margin-top:auto; width:100%; background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); font-size:13px; font-weight:700; padding:10px; border-radius:8px;">
          TechyBoy-Setup.exe (Verified)
        </div>
      </div>

      <!-- Card 2: Android APK -->
      <div style="flex:1; background:rgba(15,23,42,0.85); border:1px solid rgba(16,185,129,0.3); border-radius:14px; padding:24px; display:flex; flex-direction:column; align-items:center; text-align:center;">
        <div style="width:64px; height:64px; background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.3); border-radius:16px; display:flex; align-items:center; justify-content:center; font-size:28px; margin-bottom:16px;">
          📱
        </div>
        <div style="font-size:20px; font-weight:800; color:#fff; margin-bottom:6px;">Android Native (.APK)</div>
        <div style="font-size:13px; color:#94a3b8; line-height:1.5; margin-bottom:18px;">Official signed APK (com.techyboy.platform) with AAPT compiled resources, full offline mode, and v2/v3 signatures.</div>
        <div style="margin-top:auto; width:100%; background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.4); font-size:13px; font-weight:700; padding:10px; border-radius:8px;">
          TechyBoy-Platform.apk (3.15 MB)
        </div>
      </div>

      <!-- Card 3: iOS / Web PWA -->
      <div style="flex:1; background:rgba(15,23,42,0.85); border:1px solid rgba(168,85,247,0.3); border-radius:14px; padding:24px; display:flex; flex-direction:column; align-items:center; text-align:center;">
        <div style="width:64px; height:64px; background:rgba(168,85,247,0.1); border:1px solid rgba(168,85,247,0.3); border-radius:16px; display:flex; align-items:center; justify-content:center; font-size:28px; margin-bottom:16px;">
          🍎
        </div>
        <div style="font-size:20px; font-weight:800; color:#fff; margin-bottom:6px;">iPhone / iPad (iOS PWA)</div>
        <div style="font-size:13px; color:#94a3b8; line-height:1.5; margin-bottom:18px;">Zero-install web application for Safari. One-tap Add to Home Screen with full-screen viewport and ServiceWorker caching.</div>
        <div style="margin-top:auto; width:100%; background:rgba(168,85,247,0.15); color:#c084fc; border:1px solid rgba(168,85,247,0.4); font-size:13px; font-weight:700; padding:10px; border-radius:8px;">
          Apple Touch Icon & Web App
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const screenshots = [
    { name: "TechyBoy-Screenshot-1-CloneForge.png", html: html1 },
    { name: "TechyBoy-Screenshot-2-Dashboard.png", html: html2 },
    { name: "TechyBoy-Screenshot-3-Websites.png", html: html3 },
    { name: "TechyBoy-Screenshot-4-CrossPlatform.png", html: html4 },
  ];

  const userDownloadsDir = "C:\\Users\\ammar\\Downloads";
  const storeAssetsDir = path.join(rootDir, "uptodown-release-package", "store-assets");
  const publicDownloadsDir = path.join(rootDir, "public", "downloads");

  for (let i = 0; i < screenshots.length; i++) {
    const item = screenshots[i];
    console.log(`[${i + 1}/4] Rendering ${item.name}...`);
    await page.setContent(item.html, { waitUntil: "networkidle" });

    // Output paths
    const userPath = path.join(userDownloadsDir, item.name);
    const storeAssetPath = path.join(storeAssetsDir, item.name);
    const publicPath = path.join(publicDownloadsDir, item.name);

    await page.screenshot({ path: userPath, type: "png" });
    fs.copyFileSync(userPath, storeAssetPath);
    fs.copyFileSync(userPath, publicPath);

    console.log(` -> Saved to: ${userPath}`);
  }

  await browser.close();
  console.log("==> All 4 screenshots generated successfully!");
}

generateStoreScreenshots().catch((err) => {
  console.error("Error generating screenshots:", err);
  process.exit(1);
});
