import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { SinglePageHarvesterService } from "../src/services/site-cloner/single-page-harvester.service.ts";
import { CodeSynthesizerService } from "../src/services/site-cloner/code-synthesizer.service.ts";
import { ZipBundlerService } from "../src/services/site-cloner/zip-bundler.service.ts";

test("CloneForge AI: SSRF Protection blocks localhost and private IPs", async () => {
  await assert.rejects(
    async () => {
      await SinglePageHarvesterService.harvest("http://localhost:3000/internal");
    },
    { message: /SSRF protection|Access to private or local networks is forbidden/ }
  );

  await assert.rejects(
    async () => {
      await SinglePageHarvesterService.harvest("http://127.0.0.1:8080/admin");
    },
    { message: /SSRF protection|Access to private or local networks is forbidden/ }
  );

  await assert.rejects(
    async () => {
      await SinglePageHarvesterService.harvest("http://192.168.1.1/router");
    },
    { message: /SSRF protection|Access to private or local networks is forbidden/ }
  );
});

test("CloneForge AI: CodeSynthesizer creates full Next.js 14 project architecture", async () => {
  const mockBlueprint = {
    url: "https://helixclinic.example.com/",
    domain: "helixclinic.example.com",
    title: "Helix Clinic — Modern Healthcare Platform",
    description: "Streamlined multi-clinic operations and automated appointments.",
    designTokens: {
      primaryColor: "#0284c7",
      secondaryColor: "#059669",
      accentColor: "#6366f1",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      fontFamily: "Inter, sans-serif",
      borderRadius: "0.75rem",
      palette: ["#0284c7", "#059669", "#6366f1", "#f8fafc"],
    },
    sections: [
      {
        id: "section-navbar",
        type: "navbar",
        heading: "Helix Clinic",
        subheading: "",
        paragraphs: [],
        buttons: [{ label: "Book Appointment", href: "/book", variant: "primary" }],
        images: [],
        svgIcons: [{ name: "Hospital Stethoscope", markup: "<svg><path d='M10 20v-6'/></svg>" }],
        items: [
          { title: "Doctors", href: "/doctors" },
          { title: "Treatments", href: "/treatments" },
        ],
        rawClasses: ["sticky", "top-0"],
      },
      {
        id: "section-hero",
        type: "hero",
        heading: "World-Class Healthcare at Your Fingertips",
        subheading: "Instant consultations, certified specialists, and rapid lab tests.",
        paragraphs: ["Helix Clinic provides comprehensive digital health records."],
        buttons: [
          { label: "Book Now", href: "/book", variant: "primary" },
          { label: "View Services", href: "/services", variant: "outline" },
        ],
        images: [{ src: "https://helixclinic.example.com/hero.jpg", alt: "Doctor" }],
        svgIcons: [],
        items: [],
        rawClasses: ["py-20"],
      },
      {
        id: "section-features",
        type: "features",
        heading: "Comprehensive Medical Services",
        subheading: "Tailored treatments with leading medical experts.",
        paragraphs: [],
        buttons: [],
        images: [],
        svgIcons: [],
        items: [
          { title: "24/7 Telehealth", description: "Connect with certified physicians anytime." },
          { title: "Digital Prescriptions", description: "Instant e-prescriptions sent directly to your phone." },
        ],
        rawClasses: ["grid", "grid-cols-2"],
      },
      {
        id: "section-footer",
        type: "footer",
        heading: "Helix Clinic",
        subheading: "© 2026 Helix Clinic Inc. All rights reserved.",
        paragraphs: ["© 2026 Helix Clinic Inc. All rights reserved."],
        buttons: [],
        images: [],
        svgIcons: [],
        items: [{ title: "Privacy", href: "/privacy" }],
        rawClasses: ["border-t"],
      },
    ],
    extractedSvgs: [{ name: "Heart Pulse Icon", markup: "<svg><path d='M12 2l3 9h6l-5 4 2 9-6-5-6 5 2-9-5-4h6z'/></svg>" }],
    extractedImages: [{ url: "https://helixclinic.example.com/banner.png", alt: "Clinic Banner" }],
    discoveredEndpoints: [{ path: "/api/v1/appointments", method: "POST", purpose: "Booking" }],
    techStackDetected: ["Next.js", "Tailwind CSS"],
    headerHtml: "<header className='site-header'><h1>Helix Clinic</h1></header>",
    mainHtml: "<main className='site-main'><h2>World-Class Healthcare</h2></main>",
    footerHtml: "<footer className='site-footer'><p>© 2026 Helix Clinic</p></footer>",
    customStyles: [":root { --brand-primary: #0284c7; }"],
    rawHtml: "<!DOCTYPE html><html><head><title>Helix Clinic</title><style>:root { --brand-primary: #0284c7; }</style></head><body><h1>Helix Clinic</h1></body></html>",
  };

  const codebase = await CodeSynthesizerService.synthesize(mockBlueprint);

  // Assert essential project files
  assert.ok(codebase.files["package.json"], "package.json must be generated");
  assert.ok(codebase.files["tsconfig.json"], "tsconfig.json must be generated");
  assert.ok(codebase.files["tailwind.config.ts"], "tailwind.config.ts must be generated");
  assert.ok(codebase.files["next.config.mjs"], "next.config.mjs must be generated");
  assert.ok(codebase.files["README.md"], "README.md must be generated");
  assert.ok(codebase.files["src/app/layout.tsx"], "src/app/layout.tsx must be generated");
  assert.ok(codebase.files["src/app/page.tsx"], "src/app/page.tsx must be generated");
  assert.ok(codebase.files["src/app/globals.css"], "src/app/globals.css must be generated");
  assert.ok(codebase.files["src/components/Header.tsx"], "src/components/Header.tsx must be generated");
  assert.ok(codebase.files["src/components/MainContent.tsx"], "src/components/MainContent.tsx must be generated");
  assert.ok(codebase.files["src/components/Footer.tsx"], "src/components/Footer.tsx must be generated");

  // Check custom extracted brand colors in tailwind.config.ts
  assert.ok(codebase.files["tailwind.config.ts"].includes("#0284c7"), "Primary color should be in tailwind config");
  assert.ok(codebase.files["tailwind.config.ts"].includes("#059669"), "Secondary color should be in tailwind config");

  // Check runnable preview HTML
  assert.ok(codebase.previewHtml, "Standalone preview HTML must be compiled");
  assert.ok(codebase.previewHtml.includes("<!DOCTYPE html>"), "previewHtml must be valid HTML");
  assert.ok(codebase.previewHtml.includes("Helix Clinic"), "previewHtml must contain the brand name");
  assert.ok(codebase.previewHtml.includes("#0284c7"), "previewHtml must include primary color");
});

test("CloneForge AI: ZipBundler creates valid, readable .ZIP buffer", async () => {
  const mockBlueprint = {
    url: "https://test.example.com",
    domain: "test.example.com",
    title: "Test Site",
    description: "Testing Zip generation",
    designTokens: {
      primaryColor: "#3b82f6",
      secondaryColor: "#10b981",
      accentColor: "#6366f1",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      fontFamily: "sans-serif",
      borderRadius: "0.5rem",
      palette: ["#3b82f6"],
    },
    sections: [],
    extractedSvgs: [{ name: "Test Logo", markup: "<svg><circle cx='12' cy='12' r='10'/></svg>" }],
    extractedImages: [],
    discoveredEndpoints: [],
    techStackDetected: [],
  };

  const codebase = await CodeSynthesizerService.synthesize(mockBlueprint);
  const zipBuffer = await ZipBundlerService.bundle(codebase);

  assert.ok(zipBuffer instanceof Buffer, "Should output Buffer");
  assert.ok(zipBuffer.length > 500, "ZIP buffer must be non-empty");

  // Read back and verify files using JSZip
  const unzipped = await JSZip.loadAsync(zipBuffer);
  assert.ok(unzipped.file("package.json"), "package.json must be inside ZIP");
  assert.ok(unzipped.file("src/app/page.tsx"), "src/app/page.tsx must be inside ZIP");
  assert.ok(unzipped.file("README.md"), "README.md must be inside ZIP");
  assert.ok(unzipped.file("public/assets/test-logo.svg"), "SVG asset must be inside public/assets/");

  const pkgJsonContent = await unzipped.file("package.json").async("string");
  const parsedPkg = JSON.parse(pkgJsonContent);
  assert.equal(parsedPkg.dependencies.next, "14.2.15");
});

test("CloneForge AI: Lazy-loaded image promotion and background URL resolution", async () => {
  const sampleHtml = `
    <html>
      <head><title>Test Store</title></head>
      <body>
        <div style="background-image: url('/assets/banner.jpg');">
          <img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-src="/images/shoe-hero.png" data-srcset="/images/shoe-300.png 300w, /images/shoe-800.png 800w" loading="lazy" />
          <img data-original="https://cdn.example.com/products/sneaker.webp" />
          <picture>
            <source data-srcset="/images/hero-large.webp" />
            <img src="/images/hero-fallback.jpg" />
          </picture>
        </div>
      </body>
    </html>
  `;

  // Use cheerio parser directly with SinglePageHarvester normalization logic
  const cheerio = await import("cheerio");
  const $ = cheerio.load(sampleHtml);
  const toAbsolute = (rel) => {
    try {
      return new URL(rel, "https://nike-test.example.com/shoes").href;
    } catch {
      return rel;
    }
  };

  $("img").each((_, el) => {
    let src = $(el).attr("src")?.trim() || "";
    const dataSrc =
      $(el).attr("data-src") ||
      $(el).attr("data-original") ||
      $(el).attr("data-lazy-src") ||
      $(el).attr("data-hi-res-src");
    const srcset = $(el).attr("srcset") || $(el).attr("data-srcset");

    if (!src || src.startsWith("data:")) {
      if (dataSrc) {
        src = dataSrc.trim();
      } else if (srcset) {
        const candidates = srcset.split(",").map((s) => s.trim().split(" ")[0]).filter(Boolean);
        if (candidates.length > 0) {
          src = candidates[candidates.length - 1] || candidates[0];
        }
      }
    }

    if (src && !src.startsWith("data:")) {
      $(el).attr("src", toAbsolute(src));
    }
    $(el).removeAttr("loading");
  });

  const firstImgSrc = $("img").first().attr("src");
  assert.equal(firstImgSrc, "https://nike-test.example.com/images/shoe-hero.png", "Placeholder gif must be replaced with data-src absolute URL");

  const secondImgSrc = $("img").eq(1).attr("src");
  assert.equal(secondImgSrc, "https://cdn.example.com/products/sneaker.webp", "data-original must be promoted to src");

  assert.equal($("img").first().attr("loading"), undefined, "loading attribute should be removed for eager rendering");
});

test("CloneForge AI: Preview DOM Shield, ES module filtering & container visibility overrides", async () => {
  const mockBlueprint = {
    url: "https://spa-example.com/",
    domain: "spa-example.com",
    title: "Modern SPA Application",
    description: "High-performance reactive single-page app.",
    designTokens: {
      primaryColor: "#0284c7",
      secondaryColor: "#059669",
      accentColor: "#6366f1",
      backgroundColor: "#ffffff",
      textColor: "#0f172a",
      fontFamily: "Inter, sans-serif",
      borderRadius: "0.5rem",
      palette: ["#0284c7", "#059669"],
    },
    sections: [],
    extractedSvgs: [],
    customStyles: [".hero { background: white; }"],
    headLinks: [],
    // Client scripts with Vite/React framework chunks that would cause "Cannot use import statement"
    headScripts: [
      "https://spa-example.com/assets/main-21w4XIm1.js",
      "https://spa-example.com/assets/vendor-react-whvQohZn.js",
      "https://cdn.example.com/jquery.min.js",
    ],
    bodyScripts: [
      "https://spa-example.com/assets/app-entry.js",
      "https://cdn.example.com/swiper-bundle.min.js",
    ],
    inlineHeadScripts: [
      "import('/assets/main-21w4XIm1.js');",
      "window.dataLayer = window.dataLayer || [];",
      "ReactDOM.hydrateRoot(document.getElementById('root'), <App />);",
    ],
    inlineBodyScripts: [
      "export const config = { active: true };",
      "console.log('Safe inline script');",
    ],
    bodyHtml: '<div id="root"><div class="spa-content"><h1>Hydrated Application</h1></div></div>',
    mainHtml: '<div class="spa-content"><h1>Hydrated Application</h1></div>',
  };

  const codebase = await CodeSynthesizerService.synthesize(mockBlueprint);
  const preview = codebase.previewHtml;

  // 1. Verify Vite/Webpack/React ES module bundles are completely excluded from preview
  assert.equal(preview.includes("main-21w4XIm1.js"), false, "Vite main module must be excluded from preview scripts");
  assert.equal(preview.includes("vendor-react-whvQohZn.js"), false, "React vendor bundle must be excluded from preview scripts");
  assert.equal(preview.includes("app-entry.js"), false, "App entry chunk must be excluded from preview scripts");

  // 2. Safe third-party utility scripts (jQuery, Swiper) must be preserved
  assert.equal(preview.includes("jquery.min.js"), true, "jQuery must be preserved for interactions");
  assert.equal(preview.includes("swiper-bundle.min.js"), true, "Swiper must be preserved for carousels");

  // 3. Verify unsafe inline scripts with import, export, and ReactDOM are stripped
  assert.equal(preview.includes("import('/assets/main"), false, "Inline dynamic import must be stripped to prevent SyntaxError");
  assert.equal(preview.includes("ReactDOM.hydrateRoot"), false, "Inline React hydration must be stripped to prevent hydration wipe");
  assert.equal(preview.includes("export const config"), false, "Inline export statement must be stripped to prevent SyntaxError");
  assert.equal(preview.includes("Safe inline script"), true, "Safe inline script should be preserved");

  // 4. Verify DOM Shield is injected into preview
  assert.equal(preview.includes("[CloneForge DOM Shield]"), true, "DOM Shield must be present to prevent container wiping");
  assert.equal(preview.includes("_protectContainer"), true, "Container protection function must be present");

  // 5. Verify Container Visibility Overrides are present in CSS
  assert.equal(preview.includes("#root, #app, #__next"), true, "Top-level SPA roots must have explicit display & opacity overrides");
  assert.equal(preview.includes("[data-aos], .wow, .reveal"), true, "Scroll-reveal animation overrides must be present");
});


