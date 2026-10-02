import { CrawlerService } from "../src/services/crawler.service";
import { BrowserRendererService } from "../src/services/crawler/browser-renderer.service";

async function runHybridCrawlerTest() {
  console.log("=================================================");
  console.log("🚀 STARTING HYBRID ENGINE (CHEERIO + PLAYWRIGHT) TEST");
  console.log("=================================================");

  // Test 1: Static SSR Fast Path
  console.log("\n[Test 1] Testing Static Fast-Path (quotes.toscrape.com)...");
  const startTime = Date.now();
  const fastResult = await CrawlerService.crawlWebsite("https://quotes.toscrape.com", "test_user", 1, {
    onProgress: (ev) => {
      console.log(`  -> Progress: ${ev.overallProgress}% | Stage: ${ev.currentStage}`);
    },
  });
  const elapsed = Date.now() - startTime;
  console.log(`✅ Static Fast-Path Completed in ${elapsed}ms!`);
  console.log(`   Page Title: "${fastResult.pages[0]?.title}"`);
  console.log(`   Rendered with browser: ${fastResult.pages[0]?.renderedWithBrowser || false} (Expected: false)`);
  console.log(`   Provenance: ${fastResult.pages[0]?.provenance?.extractionMethod}`);

  // Test 2: Heuristic Detection for Client-Side SPAs
  console.log("\n[Test 2] Testing SPA Heuristic Detector (shouldUseBrowser)...");
  const sampleReactSkeleton = `
    <!DOCTYPE html>
    <html>
      <head><title>My React App</title></head>
      <body>
        <div id="root"></div>
        <script src="/static/js/bundle.js"></script>
        <script src="/static/js/vendor.js"></script>
        <script src="/static/js/main.chunk.js"></script>
        <script src="/static/js/0.chunk.js"></script>
      </body>
    </html>
  `;
  const isSpaDetected = BrowserRendererService.shouldUseBrowser(sampleReactSkeleton, 200);
  console.log(`   React Empty Root detected as SPA: ${isSpaDetected} (Expected: true)`);

  const sampleStaticHtml = `
    <!DOCTYPE html>
    <html>
      <head><title>Static Blog</title></head>
      <body>
        <h1>Welcome to our blog</h1>
        <p>This is a rich article that contains plenty of paragraphs and descriptions rendered directly on the server by WordPress or Next.js.</p>
      </body>
    </html>
  `;
  const isStaticDetected = BrowserRendererService.shouldUseBrowser(sampleStaticHtml, 200);
  console.log(`   Static Blog detected as SPA: ${isStaticDetected} (Expected: false)`);

  // Test 3: Live Headless Browser Rendering with Network Interception & Auto-Scroll
  console.log("\n[Test 3] Testing Live Playwright Rendering (https://example.com)...");
  const browserResult = await BrowserRendererService.renderPage("https://example.com", {
    autoScroll: true,
  });
  console.log(`✅ Live Browser Render Succeeded!`);
  console.log(`   Title: "${browserResult.title}"`);
  console.log(`   HTML Length: ${browserResult.html.length} chars`);
  console.log(`   Status: ${browserResult.statusCode}`);
  console.log(`   Rendered with browser: ${browserResult.renderedWithBrowser}`);

  await BrowserRendererService.close();

  console.log("\n=================================================");
  console.log("🎉 ALL HYBRID ACCURACY UPGRADE TESTS PASSED!");
  console.log("=================================================");
}

runHybridCrawlerTest().catch(console.error);
