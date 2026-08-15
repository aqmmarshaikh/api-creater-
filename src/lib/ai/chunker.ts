import { WebsiteSnapshotRecord, PageSnapshotRecord } from "@/types/snapshot";
import { AiChunk } from "@/types/ai";
import { hashSecret } from "@/lib/security/crypto";

export class AiChunker {
  /**
   * Chunks a complete website snapshot into focused, semantic AI inputs.
   */
  static createChunks(
    snapshot: WebsiteSnapshotRecord,
    pages: PageSnapshotRecord[]
  ): AiChunk[] {
    const chunks: AiChunk[] = [];
    let seq = 0;

    // 1. Website Overview Chunk
    const overviewData = {
      websiteId: snapshot.websiteId,
      url: snapshot.url,
      domain: snapshot.domain,
      title: snapshot.title,
      description: snapshot.description,
      pageCount: snapshot.pageCount,
      crawlStatus: snapshot.status,
      technologies: snapshot.technologies,
      pagesIndex: pages.map((p) => ({ pageId: p.pageId, url: p.url, title: p.title })),
    };

    chunks.push({
      chunkId: `chk_overview_${snapshot.id}`,
      snapshotId: snapshot.id,
      type: "website_overview",
      sequence: seq++,
      inputHash: hashSecret(JSON.stringify(overviewData)),
      data: overviewData,
    });

    // 2. Page Content & Structure Chunks (Per Page)
    for (const page of pages) {
      const pageContentData = {
        pageId: page.pageId,
        url: page.url,
        title: page.title,
        description: page.description,
        headings: page.content?.headings || [],
        paragraphs: (page.content?.paragraphs || []).slice(0, 30), // Bound max paragraphs
        buttons: page.content?.buttons || [],
        links: (page.content?.links || []).slice(0, 30),
        faqs: page.content?.faqs || [],
        forms: page.content?.forms || [],
        ctas: page.content?.ctas || [],
        seo: page.seo,
      };

      chunks.push({
        chunkId: `chk_page_${page.pageId}`,
        snapshotId: snapshot.id,
        pageId: page.pageId,
        type: "page_content",
        sequence: seq++,
        inputHash: hashSecret(JSON.stringify(pageContentData)),
        data: pageContentData,
      });
    }

    // 3. Global Design Tokens & Styles Chunk
    const designData = {
      snapshotId: snapshot.id,
      computedStyles: snapshot.designTokens || {},
      pageStyles: pages.map((p) => ({
        pageId: p.pageId,
        url: p.url,
        fonts: p.design?.fontFamilies || [],
        colors: p.design?.colors || [],
        layout: p.design?.layout || {},
      })),
    };

    chunks.push({
      chunkId: `chk_design_${snapshot.id}`,
      snapshotId: snapshot.id,
      type: "page_design",
      sequence: seq++,
      inputHash: hashSecret(JSON.stringify(designData)),
      data: designData,
    });

    // 4. Component Inventory & Navigation Chunk
    const componentData = {
      snapshotId: snapshot.id,
      navigation: {
        links: pages.flatMap((p) => p.navigation?.menuItems || []),
      },
      discoveredComponents: pages.flatMap((p) => p.components || []).slice(0, 50),
    };

    chunks.push({
      chunkId: `chk_components_${snapshot.id}`,
      snapshotId: snapshot.id,
      type: "components",
      sequence: seq++,
      inputHash: hashSecret(JSON.stringify(componentData)),
      data: componentData,
    });

    // 5. Responsive Behavior Chunk
    const responsiveData = {
      snapshotId: snapshot.id,
      viewportsAnalyzed: ["desktop_1920x1080", "tablet_768x1024", "mobile_375x812"],
      responsiveObservations: pages.map((p) => ({
        pageId: p.pageId,
        url: p.url,
        mobileDifferences: p.responsive?.mobileDifferences || [],
      })),
    };

    chunks.push({
      chunkId: `chk_responsive_${snapshot.id}`,
      snapshotId: snapshot.id,
      type: "responsive",
      sequence: seq++,
      inputHash: hashSecret(JSON.stringify(responsiveData)),
      data: responsiveData,
    });

    return chunks;
  }
}
