# Website Crawler, Playwright Worker & Snapshot Engine Architecture

## 1. Scope & Execution Environment
- **Server-Side Isolation**: The website crawler runs in a standalone worker process or server-side background job (never in the client's browser).
- **Public Websites Only**: Authentication-required, paywalled, or internal intranet domains are strictly rejected.
- **Robots.txt & Sitemap Compliance**: Respects `robots.txt` disallow rules and processes `sitemap.xml` / `sitemap-index.xml` for URL discovery.

---

## 2. Playwright Headless Browser Extraction Pipeline
```
Target URL ──► SSRF & Robots Check ──► Priority Queue ──► Playwright Browser Context
                                                                    │
   ┌────────────────────────────────────────────────────────────────┤
   ▼                                                                ▼
1. Rendered DOM HTML                                     2. Full-Page & Responsive Screenshots
3. Visible Semantic Text (H1-H6, P, Lists, CTA)          4. Computed Styles & Color Palette
5. Discovered Assets (Images, SVGs, Fonts, Videos)       6. SEO & Schema.org JSON-LD
```

---

## 3. Snapshot Data Storage Strategy
- Metadata, page summaries, and token frequencies are stored in Firestore (`websites/{websiteId}/snapshots/{snapshotId}`).
- Heavy binary assets (screenshots, raw rendered HTML) are stored in Cloud Storage with authenticated references.
