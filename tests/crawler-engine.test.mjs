import test from "node:test";
import assert from "node:assert/strict";
import * as cheerio from "cheerio";

// Import crawler services and extractors
import { ProductExtractorService } from "../src/services/crawler/product-extractor.service.ts";
import { PricingExtractorService } from "../src/services/crawler/pricing-extractor.service.ts";
import { ServicesExtractorService } from "../src/services/crawler/services-extractor.service.ts";
import { ReviewsExtractorService } from "../src/services/crawler/reviews-extractor.service.ts";
import { BusinessExtractorService } from "../src/services/crawler/business-extractor.service.ts";
import { ProvenanceTrackerService } from "../src/services/crawler/provenance-tracker.service.ts";
import { ContentExtractorService } from "../src/services/crawler/content-extractor.service.ts";
import { CrawlQueueService } from "../src/services/crawler/crawl-queue.service.ts";
import { UrlNormalizerService } from "../src/services/crawler/url-normalizer.service.ts";
import { ApiHarvesterService } from "../src/services/crawler/api-harvester.service.ts";
import { IntegrationsDetectorService } from "../src/services/crawler/integrations-detector.service.ts";
import { RichMediaService } from "../src/services/crawler/rich-media.service.ts";
import { SecurityAuditService } from "../src/services/crawler/security-audit.service.ts";

test("NEXT-GEN CRAWLING & DEEP DATA EXTRACTION SUITE", async (t) => {
  // ==========================================
  // 1. PRODUCT EXTRACTION TESTS
  // ==========================================
  await t.test("1. Product Extractor: parses JSON-LD Product with prices, SKU, brand, and stock status", () => {
    const html = `
      <html>
        <head>
          <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": "Cloud Intelligence Pro",
            "description": "Enterprise cloud telemetry suite",
            "sku": "CIP-001",
            "brand": { "@type": "Brand", "name": "TechyCorp" },
            "offers": {
              "@type": "Offer",
              "price": "199.99",
              "priceCurrency": "USD",
              "availability": "https://schema.org/InStock"
            },
            "aggregateRating": {
              "@type": "AggregateRating",
              "ratingValue": "4.8",
              "reviewCount": "124"
            },
            "image": ["https://example.com/assets/pro.png"]
          }
          </script>
        </head>
        <body></body>
      </html>
    `;
    const $ = cheerio.load(html);
    const structuredData = [{
      type: "Product",
      raw: "",
      parsed: {
        "@type": "Product",
        name: "Cloud Intelligence Pro",
        description: "Enterprise cloud telemetry suite",
        sku: "CIP-001",
        brand: { "@type": "Brand", name: "TechyCorp" },
        offers: {
          "@type": "Offer",
          price: "199.99",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
        },
        aggregateRating: {
          ratingValue: "4.8",
          reviewCount: "124",
        },
        image: ["https://example.com/assets/pro.png"],
      },
    }];

    const products = ProductExtractorService.extract($, "https://example.com/store/pro", structuredData);
    assert.equal(products.length, 1);
    const p = products[0];
    assert.equal(p.name, "Cloud Intelligence Pro");
    assert.equal(p.price, 199.99);
    assert.equal(p.currency, "USD");
    assert.equal(p.currencySymbol, "$");
    assert.equal(p.availability, "InStock");
    assert.equal(p.sku, "CIP-001");
    assert.equal(p.brand, "TechyCorp");
    assert.equal(p.rating?.score, 4.8);
    assert.equal(p.rating?.reviewCount, 124);
    assert.equal(p.sourcePageUrl, "https://example.com/store/pro");
  });

  await t.test("2. Product Extractor: parses OpenGraph tags and DOM e-commerce cards", () => {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Wireless Noise-Cancelling Headphones">
          <meta property="og:description" content="High fidelity wireless audio">
          <meta property="product:price:amount" content="249.00">
          <meta property="product:price:currency" content="EUR">
          <meta property="product:availability" content="in stock">
        </head>
        <body>
          <div class="product-card" data-product-id="prod_dom_99">
            <h3 class="product-title">Ergonomic Office Chair</h3>
            <span class="price">€350.00</span>
            <span class="regular-price">€420.00</span>
            <span class="badge in-stock">Available Now</span>
            <img class="product-image" src="/images/chair.jpg" alt="Ergonomic Chair" />
          </div>
        </body>
      </html>
    `;
    const $ = cheerio.load(html);
    const products = ProductExtractorService.extract($, "https://example.com/catalog", []);
    assert.equal(products.length, 2);

    // First is OpenGraph product
    const ogProd = products.find((p) => p.name.includes("Headphones"));
    assert.ok(ogProd);
    assert.equal(ogProd.price, 249.00);
    assert.equal(ogProd.currency, "EUR");
    assert.equal(ogProd.currencySymbol, "€");
    assert.equal(ogProd.availability, "InStock");

    // Second is DOM product card
    const domProd = products.find((p) => p.name.includes("Chair"));
    assert.ok(domProd);
    assert.equal(domProd.salePrice, 350.00);
    assert.equal(domProd.regularPrice, 420.00);
    assert.equal(domProd.currency, "EUR");
    assert.equal(domProd.availability, "InStock");
    assert.ok(domProd.images?.[0]?.includes("/images/chair.jpg"));
  });

  await t.test("3. Product Extractor: extracts products from intercepted network JSON API responses", () => {
    const html = `<html><body><div id="root">Loading React catalog...</div></body></html>`;
    const $ = cheerio.load(html);
    const interceptedJson = [
      {
        url: "https://example.com/api/products.json",
        data: [
          {
            id: "sku_json_101",
            title: "Autonomous AI Agent Runner",
            description: "High concurrency autonomous agent runner",
            price: 79.50,
            currency: "USD",
            in_stock: true,
            sku: "AGENT-RUN-101",
            vendor: "TechyAI",
          },
        ],
      },
    ];

    const products = ProductExtractorService.extract($, "https://example.com/products", [], interceptedJson);
    assert.equal(products.length, 1);
    const p = products[0];
    assert.equal(p.name, "Autonomous AI Agent Runner");
    assert.equal(p.price, 79.50);
    assert.equal(p.currency, "USD");
    assert.equal(p.availability, "InStock");
    assert.equal(p.sku, "AGENT-RUN-101");
    assert.equal(p.brand, "TechyAI");
  });

  // ==========================================
  // 2. PRICING PLANS EXTRACTION TESTS
  // ==========================================
  await t.test("4. Pricing Extractor: extracts subscription tiers, popular badges, and features", () => {
    const html = `
      <div class="pricing-container">
        <div class="pricing-card">
          <h3 class="plan-name">Starter Plan</h3>
          <div class="price">$19 / month</div>
          <p class="description">Ideal for individuals and small projects</p>
          <ul class="features">
            <li>Up to 5 active API keys</li>
            <li>1,000 monthly snapshots</li>
            <li class="disabled">Dedicated support</li>
          </ul>
          <a href="/signup?plan=starter" class="cta-btn">Start Free Trial</a>
        </div>
        <div class="pricing-card popular featured">
          <span class="badge">Most Popular</span>
          <h3 class="plan-name">Growth Plan</h3>
          <div class="price">$49 / mo</div>
          <p class="description">For scaling tech companies</p>
          <ul class="features">
            <li>Unlimited API keys</li>
            <li>10,000 monthly snapshots</li>
            <li>Priority 24/7 support</li>
          </ul>
          <a href="/signup?plan=growth" class="cta-btn">Upgrade to Growth</a>
        </div>
      </div>
    `;
    const $ = cheerio.load(html);
    const plans = PricingExtractorService.extract($, "https://example.com/pricing");
    assert.equal(plans.length, 2);

    const starter = plans[0];
    assert.equal(starter.planName, "Starter Plan");
    assert.equal(starter.numericPrice, 19);
    assert.equal(starter.currency, "$");
    assert.equal(starter.billingCycle, "monthly");
    assert.equal(starter.isPopular, false);
    assert.ok(starter.features.includes("Up to 5 active API keys"));
    assert.ok(starter.excludedFeatures?.includes("Dedicated support"));

    const growth = plans[1];
    assert.equal(growth.planName, "Growth Plan");
    assert.equal(growth.numericPrice, 49);
    assert.equal(growth.isPopular, true);
    assert.equal(growth.billingCycle, "monthly");
    assert.ok(growth.features.includes("Unlimited API keys"));
    assert.ok(growth.cta?.href?.includes("/signup?plan=growth"));
  });

  // ==========================================
  // 3. SERVICES EXTRACTION TESTS
  // ==========================================
  await t.test("5. Services Extractor: extracts services from JSON-LD and semantic DOM cards", () => {
    const html = `
      <div class="services-grid">
        <div class="service-card">
          <h3 class="title">Cloud Migration Advisory</h3>
          <p class="description">End-to-end multi-cloud infrastructure migration and Zero-Trust re-architecture.</p>
          <ul class="deliverables">
            <li>Architecture Assessment</li>
            <li>Cost Optimization Roadmap</li>
            <li>Zero-Downtime Migration Execution</li>
          </ul>
          <a href="/contact?service=migration" class="cta">Book Consultation</a>
        </div>
      </div>
    `;
    const $ = cheerio.load(html);
    const structuredData = [{
      type: "Service",
      raw: "",
      parsed: {
        "@type": "Service",
        name: "Penetration Testing & Red Teaming",
        description: "Rigorous offensive security assessments and vulnerability auditing.",
        serviceType: "Cybersecurity",
      },
    }];

    const services = ServicesExtractorService.extract($, "https://example.com/services", structuredData);
    assert.equal(services.length, 2);

    const jsonLdSrv = services.find((s) => s.name.includes("Penetration"));
    assert.ok(jsonLdSrv);
    assert.equal(jsonLdSrv.category, "Cybersecurity");

    const domSrv = services.find((s) => s.name.includes("Cloud Migration"));
    assert.ok(domSrv);
    assert.ok(domSrv.deliverables?.includes("Architecture Assessment"));
    assert.ok(domSrv.cta?.href?.includes("/contact?service=migration"));
  });

  // ==========================================
  // 4. REVIEWS & TESTIMONIALS EXTRACTION TESTS
  // ==========================================
  await t.test("6. Reviews Extractor: extracts customer testimonials with author, role, rating, and quotes", () => {
    const html = `
      <section class="testimonials">
        <div class="testimonial-card">
          <div class="rating">5 stars</div>
          <p class="quote">"TechyAPI cut our data ingestion pipeline development time from 3 months down to 4 days."</p>
          <span class="author">Elena Rostova</span>
          <span class="role">VP of Engineering at FinScale</span>
        </div>
      </section>
    `;
    const $ = cheerio.load(html);
    const structuredData = [{
      type: "Review",
      raw: "",
      parsed: {
        "@type": "Review",
        author: { "@type": "Person", name: "Marcus Vance" },
        reviewBody: "Rock-solid reliability and unparalleled data fidelity for modern web intelligence.",
        reviewRating: { ratingValue: "5" },
        datePublished: "2026-03-15",
      },
    }];

    const reviews = ReviewsExtractorService.extract($, "https://example.com/testimonials", structuredData);
    assert.equal(reviews.length, 2);

    const jsonLdRev = reviews.find((r) => r.author === "Marcus Vance");
    assert.ok(jsonLdRev);
    assert.equal(jsonLdRev.rating, 5);
    assert.equal(jsonLdRev.datePublished, "2026-03-15");

    const domRev = reviews.find((r) => r.author === "Elena Rostova");
    assert.ok(domRev);
    assert.equal(domRev.roleOrTitle, "VP of Engineering at FinScale");
    assert.ok(domRev.reviewBody.includes("cut our data ingestion pipeline"));
  });

  // ==========================================
  // 5. BUSINESS PROFILE & CONTACT EXTRACTION TESTS
  // ==========================================
  await t.test("7. Business Extractor: synthesizes brand, legal entity, physical address, and hours", () => {
    const html = `
      <html>
        <head>
          <meta property="og:site_name" content="TechyAPI Global Inc.">
          <meta name="description" content="Universal high-throughput website crawling engine.">
        </head>
        <body>
          <div class="footer">
            <address>100 Cyber Boulevard, Suite 500, San Francisco, CA 94105, USA</address>
            <div class="hours">Monday - Friday: 09:00 - 18:00 PST</div>
          </div>
        </body>
      </html>
    `;
    const $ = cheerio.load(html);
    const structuredData = [{
      type: "Organization",
      raw: "",
      parsed: {
        "@type": "Organization",
        name: "TechyAPI Technologies",
        legalName: "TechyAPI Technologies Inc.",
        slogan: "Intelligence from any public web page",
        address: {
          "@type": "PostalAddress",
          streetAddress: "100 Cyber Boulevard, Suite 500",
          addressLocality: "San Francisco",
          postalCode: "94105",
          addressCountry: "USA",
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Friday"],
            opens: "09:00",
            closes: "18:00",
          },
        ],
      },
    }];

    const contactInfo = {
      emails: ["support@techyapi.com", "press@techyapi.com"],
      phones: ["+1 415-555-0199"],
      socialLinks: [{ platform: "GitHub", url: "https://github.com/techyapi" }],
      addresses: ["100 Cyber Boulevard, Suite 500, San Francisco, CA 94105, USA"],
    };

    const profile = BusinessExtractorService.extract($, "https://techyapi.com", "techyapi.com", structuredData, contactInfo);
    assert.equal(profile.brandName, "TechyAPI Technologies");
    assert.equal(profile.legalName, "TechyAPI Technologies Inc.");
    assert.equal(profile.tagline, "Intelligence from any public web page");
    assert.ok(profile.addresses.length > 0);
    assert.equal(profile.addresses[0].city, "San Francisco");
    assert.equal(profile.addresses[0].country, "USA");
    assert.ok(profile.operatingHours && profile.operatingHours.length > 0);
    assert.ok(profile.contactInfo?.emails?.includes("support@techyapi.com"));
  });

  await t.test("8. Content Extractor: extracts physical addresses and expanded rel/data-href links", () => {
    const html = `
      <html>
        <head>
          <link rel="canonical" href="https://techyapi.com/canonical-page" />
          <link rel="next" href="https://techyapi.com/blog?page=2" />
        </head>
        <body>
          <div data-href="/dashboard/telemetry">View Telemetry</div>
          <a href="/pricing">Pricing Plans</a>
          <address>
            742 Evergreen Terrace, Springfield, OR 97477
          </address>
          <a href="tel:+1-800-555-0199">Call Us</a>
          <a href="mailto:hello@techyapi.com">Email Us</a>
        </body>
      </html>
    `;
    const $ = cheerio.load(html);
    const content = ContentExtractorService.extract($, "https://techyapi.com", "techyapi.com");

    assert.ok(content.contactInfo.emails?.includes("hello@techyapi.com"));
    assert.ok(content.contactInfo.phones?.includes("+1-800-555-0199"));
    assert.ok(content.contactInfo.addresses?.some((a) => a.includes("742 Evergreen Terrace")));

    // Verify canonical, next, and data-href were discovered
    assert.ok(content.links.some((l) => l.href.includes("/canonical-page")));
    assert.ok(content.links.some((l) => l.href.includes("/blog?page=2")));
    assert.ok(content.links.some((l) => l.href.includes("/dashboard/telemetry")));
  });

  // ==========================================
  // 6. CRAWL QUEUE PRIORITY & DIVERSITY TESTS
  // ==========================================
  await t.test("9. Crawl Queue: prioritizes business intelligence pages and balances category diversity", () => {
    const queue = new CrawlQueueService();
    queue.enqueue("https://techyapi.com/blog/article-1", "techyapi.com", "body", 1);
    queue.enqueue("https://techyapi.com/blog/article-2", "techyapi.com", "body", 1);
    queue.enqueue("https://techyapi.com/blog/article-3", "techyapi.com", "body", 1);
    queue.enqueue("https://techyapi.com/pricing", "techyapi.com", "body", 1);
    queue.enqueue("https://techyapi.com/contact-us", "techyapi.com", "body", 1);
    queue.enqueue("https://techyapi.com/products/engine", "techyapi.com", "body", 1);

    // Pricing and Contact should have higher priority than articles and should be dequeued first!
    const first = queue.dequeue();
    assert.ok(first?.url.includes("/pricing") || first?.url.includes("/contact") || first?.url.includes("/products"));

    const second = queue.dequeue();
    assert.ok(second?.url.includes("/pricing") || second?.url.includes("/contact") || second?.url.includes("/products"));

    const third = queue.dequeue();
    assert.ok(third?.url.includes("/pricing") || third?.url.includes("/contact") || third?.url.includes("/products"));
  });

  // ==========================================
  // 7. PROVENANCE & CONFLICT DETECTION TESTS
  // ==========================================
  await t.test("10. Provenance Tracker: detects cross-page phone and price conflicts with provenance attribution", () => {
    const mockPages = [
      {
        pageId: "page_1",
        snapshotId: "snap_1",
        url: "https://techyapi.com/home",
        createdAt: Date.now(),
        content: {
          contactInfo: {
            phones: ["+1 800-111-2222"],
          },
        },
        products: [
          {
            id: "p1",
            name: "Enterprise Agent Hub",
            price: 500,
            currency: "USD",
            sourcePageUrl: "https://techyapi.com/home",
          },
        ],
      },
      {
        pageId: "page_2",
        snapshotId: "snap_1",
        url: "https://techyapi.com/contact",
        createdAt: Date.now(),
        content: {
          contactInfo: {
            phones: ["+1 800-999-8888"], // Different phone!
          },
        },
        products: [
          {
            id: "p2",
            name: "Enterprise Agent Hub",
            price: 450, // Different price!
            currency: "USD",
            sourcePageUrl: "https://techyapi.com/contact",
          },
        ],
      },
    ];

    const conflicts = ProvenanceTrackerService.detectConflicts(mockPages);
    assert.equal(conflicts.length, 2);

    const phoneConflict = conflicts.find((c) => c.field === "contactInfo.phones");
    assert.ok(phoneConflict);
    assert.equal(phoneConflict.conflictingValues.length, 2);
    assert.ok(phoneConflict.conflictingValues.some((cv) => cv.sourceUrl === "https://techyapi.com/home"));
    assert.ok(phoneConflict.conflictingValues.some((cv) => cv.sourceUrl === "https://techyapi.com/contact"));

    const priceConflict = conflicts.find((c) => c.field.toLowerCase().includes("enterprise agent hub"));
    assert.ok(priceConflict);
    assert.equal(priceConflict.conflictingValues.length, 2);
    assert.ok(priceConflict.conflictingValues.some((cv) => cv.value === "$500"));
    assert.ok(priceConflict.conflictingValues.some((cv) => cv.value === "$450"));
  });

  await t.test("11. Provenance Tracker: computes mathematical, multi-factor completeness index", () => {
    const mockPages = [
      {
        pageId: "p1",
        snapshotId: "s1",
        url: "https://techyapi.com",
        pageType: "home",
        createdAt: Date.now(),
        title: "TechyAPI - Home",
        description: "Universal crawler",
        seo: { canonicalUrl: "https://techyapi.com" },
        content: {
          headings: [
            { level: 1, text: "Welcome" },
            { level: 2, text: "Features" },
            { level: 2, text: "Pricing" },
          ],
          paragraphs: ["P1", "P2", "P3", "P4", "P5"],
          lists: [{ type: "unordered", items: ["A", "B"] }],
        },
        structuredData: [{ type: "Organization", raw: "" }],
      },
      {
        pageId: "p2",
        snapshotId: "s1",
        url: "https://techyapi.com/pricing",
        pageType: "pricing",
        createdAt: Date.now(),
        title: "TechyAPI - Pricing",
        description: "Simple pricing",
        seo: { canonicalUrl: "https://techyapi.com/pricing" },
        content: {
          headings: [{ level: 1, text: "Pricing" }, { level: 2, text: "Plans" }, { level: 3, text: "FAQ" }],
          paragraphs: ["P1", "P2", "P3", "P4", "P5"],
          tables: [{ headers: ["Tier", "Price"], rowCount: 3 }],
        },
        structuredData: [],
      },
    ];

    const contact = {
      emails: ["team@techyapi.com"],
      phones: ["+1 800-555-0100"],
      socialLinks: [{ platform: "GitHub", url: "https://github.com/techyapi" }],
    };

    const report = ProvenanceTrackerService.calculateCompleteness(mockPages, contact, true);
    assert.ok(typeof report.overallScorePct === "number");
    assert.ok(report.overallScorePct >= 60 && report.overallScorePct <= 100);
    assert.ok(report.formula.includes("Weighted aggregate"));
    assert.equal(report.breakdown.provenanceScorePct, 100);
    assert.ok(report.strengths.length > 0);
  });

  // ==========================================
  // 12. API HARVESTER TESTS (REVERSE-ENGINEERING)
  // ==========================================
  await t.test("12. ApiHarvester: extracts network APIs, script routes, Next.js manifests, and forms", () => {
    const html = `
      <html>
        <head>
          <script>
            const fetchConfig = {
              catalogUrl: "/api/v2/catalog/items",
              authEndpoint: "/api/v1/auth/login",
              gql: "/graphql"
            };
          </script>
          <script id="__NEXT_DATA__" type="application/json">
            {
              "page": "/api/v1/user/settings",
              "query": {}
            }
          </script>
        </head>
        <body>
          <form action="/api/v1/newsletter/subscribe" method="POST">
            <input type="email" name="email" required />
            <input type="text" name="firstName" />
            <button type="submit">Join</button>
          </form>
        </body>
      </html>
    `;
    const $ = cheerio.load(html);
    const interceptedNetwork = [
      {
        url: "https://example.com/api/v1/analytics/realtime?period=day&limit=10",
        data: { activeUsers: 42, latency: 15 },
      },
    ];

    const apis = ApiHarvesterService.extract($, "https://example.com/dashboard", "example.com", html, interceptedNetwork);

    assert.ok(apis.length >= 4);

    // Verify intercepted network API
    const netApi = apis.find((a) => a.discoveryMethod === "network_interception");
    assert.ok(netApi);
    assert.equal(netApi.endpoint, "/api/v1/analytics/realtime");
    assert.ok(netApi.parameters?.includes("period"));
    assert.ok(netApi.sampleResponseSnippet?.includes("activeUsers"));

    // Verify script bundle extraction
    const scriptApi = apis.find((a) => a.endpoint === "/api/v2/catalog/items");
    assert.ok(scriptApi);
    assert.equal(scriptApi.discoveryMethod, "script_analysis");

    // Verify Next.js manifest
    const nextApi = apis.find((a) => a.endpoint === "/api/v1/user/settings");
    assert.ok(nextApi);

    // Verify form action extraction
    const formApi = apis.find((a) => a.endpoint === "/api/v1/newsletter/subscribe");
    assert.ok(formApi);
    assert.equal(formApi.method, "POST");
    assert.equal(formApi.discoveryMethod, "form_action");
    assert.deepEqual(formApi.parameters, ["email", "firstName"]);
  });

  // ==========================================
  // 13. INTEGRATIONS DETECTOR TESTS
  // ==========================================
  await t.test("13. IntegrationsDetector: detects Stripe, Google Analytics, Intercom, and Crisp", () => {
    const html = `
      <html>
        <head>
          <script src="https://js.stripe.com/v3/"></script>
          <script src="https://www.googletagmanager.com/gtag/js?id=G-XYZ123"></script>
          <script>
            window.Intercom("boot", { app_id: "abc12345" });
          </script>
        </head>
        <body>
          <a href="https://wa.me/15551234567">Chat on WhatsApp</a>
        </body>
      </html>
    `;
    const $ = cheerio.load(html);
    const integrations = IntegrationsDetectorService.detect($, html);

    const names = integrations.map((i) => i.name);
    assert.ok(names.includes("Stripe"));
    assert.ok(names.includes("Google Analytics / Tag Manager"));
    assert.ok(names.includes("Intercom"));
    assert.ok(names.includes("WhatsApp Chat"));

    const stripe = integrations.find((i) => i.name === "Stripe");
    assert.equal(stripe?.category, "payment");
    assert.equal(stripe?.confidence, "high");
  });

  // ==========================================
  // 14. RICH MEDIA EXTRACTOR TESTS
  // ==========================================
  await t.test("14. RichMediaService: extracts YouTube, Vimeo, Loom, HTML5 video, audios and aggregates matrix", () => {
    const html = `
      <html>
        <body>
          <iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="Rick Astley Video"></iframe>
          <iframe src="https://player.vimeo.com/video/76979871" title="Vimeo Showcase"></iframe>
          <iframe src="https://www.loom.com/embed/ab12cd34ef56" title="Loom Demo"></iframe>
          <video src="/media/promo.mp4" aria-label="Promo Video">
            <source src="/media/promo.mp4" type="video/mp4" />
          </video>
          <audio src="https://example.com/podcasts/episode-1.mp3"></audio>
          <a href="/downloads/sample-track.wav">Download Track</a>
        </body>
      </html>
    `;
    const $ = cheerio.load(html);
    const extracted = RichMediaService.extract($, "https://example.com/tutorials");

    assert.equal(extracted.videos.length, 4);
    assert.equal(extracted.audios.length, 2);

    const yt = extracted.videos.find((v) => v.provider === "youtube");
    assert.ok(yt);
    assert.equal(yt.videoId, "dQw4w9WgXcQ");
    assert.equal(yt.title, "Rick Astley Video");

    const vimeo = extracted.videos.find((v) => v.provider === "vimeo");
    assert.ok(vimeo);
    assert.equal(vimeo.videoId, "76979871");

    const loom = extracted.videos.find((v) => v.provider === "loom");
    assert.ok(loom);
    assert.equal(loom.url, "https://www.loom.com/share/ab12cd34ef56");

    const mockPages = [
      {
        videos: extracted.videos,
        audios: extracted.audios,
        media: {
          images: [{ url: "https://example.com/1.png" }, { url: "https://example.com/2.png" }],
          svgs: [{ content: "<svg></svg>" }],
        },
      },
    ];

    const matrix = RichMediaService.aggregateMatrix(mockPages);
    assert.equal(matrix.videos.length, 4);
    assert.equal(matrix.audios.length, 2);
    assert.equal(matrix.totalImagesCount, 2);
    assert.equal(matrix.totalSvgsCount, 1);
  });

  // ==========================================
  // 15. SECURITY AUDIT TESTS
  // ==========================================
  await t.test("15. SecurityAuditService: evaluates HTTPS, HSTS, CSP, X-Frame-Options, and nosniff", () => {
    // 1. Fully secured HTTPS headers
    const secureHeaders = new Headers({
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
      "content-security-policy": "default-src 'self'",
      "x-frame-options": "DENY",
      "x-content-type-options": "nosniff",
    });

    const secureAudit = SecurityAuditService.evaluate("https://example.com", secureHeaders);
    assert.equal(secureAudit.isHttps, true);
    assert.equal(secureAudit.hstsHeaderPresent, true);
    assert.equal(secureAudit.contentSecurityPolicyPresent, true);
    assert.equal(secureAudit.antiClickjackingPresent, true);
    assert.equal(secureAudit.nosniffPresent, true);
    assert.equal(secureAudit.securityScore, 100);
    assert.equal(secureAudit.recommendations.length, 0);

    // 2. Insecure HTTP with missing headers
    const insecureHeaders = new Headers({});
    const insecureAudit = SecurityAuditService.evaluate("http://unencrypted.com", insecureHeaders);
    assert.equal(insecureAudit.isHttps, false);
    assert.equal(insecureAudit.securityScore, 0);
    assert.ok(insecureAudit.recommendations.length >= 4);
  });
});
