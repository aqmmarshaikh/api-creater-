import { CrawlerService } from "../src/services/crawler.service";
import { CrawlProgressEvent } from "../src/types/snapshot";

async function runMultiPageTest() {
  console.log("=== STARTING MULTI-PAGE REAL-TIME PROGRESS & REPORT TEST ===");
  const testUrl = "https://quotes.toscrape.com";
  console.log(`Target URL: ${testUrl}`);

  const progressEvents: CrawlProgressEvent[] = [];

  try {
    const result = await CrawlerService.crawlWebsite(testUrl, "test_user", 3, {
      onProgress: (event) => {
        progressEvents.push(event);
        console.log(
          `[Progress ${event.overallProgress}%] Stage: ${event.stageName} | Processed: ${event.pagesProcessed}/${event.pagesDiscovered} | Current: ${event.currentStage}`
        );
      },
    });

    console.log("\n=== CRAWL COMPLETED SUCCESSFULLY ===");
    console.log(`Snapshot ID: ${result.snapshot.id}`);
    console.log(`Domain: ${result.snapshot.domain}`);
    console.log(`Total Pages Processed: ${result.pages.length}`);
    console.log(`Total Progress Events: ${progressEvents.length}`);

    console.log("\n=== DETERMINISTIC CATEGORY ANALYSIS REPORT ===");
    const report = result.snapshot.analysisReport;
    if (report) {
      console.log(`- SEO Quality: ${report.seo.score !== null ? report.seo.score + "%" : "N/A"} (${report.seo.summaryNote})`);
      console.log(`- Heading Hierarchy: ${report.headings.score !== null ? report.headings.score + "%" : "N/A"} (${report.headings.summaryNote})`);
      console.log(`- Content Completeness: ${report.content.score !== null ? report.content.score + "%" : "N/A"} (${report.content.summaryNote})`);
      console.log(`- Link Integrity: ${report.links.score !== null ? report.links.score + "%" : "N/A"} (${report.links.summaryNote})`);
      console.log(`- Image Accessibility: ${report.images.score !== null ? report.images.score + "%" : "N/A"} (${report.images.summaryNote})`);
      console.log(`- Metadata Coverage: ${report.metadata.score !== null ? report.metadata.score + "%" : "N/A"} (${report.metadata.summaryNote})`);
      console.log(`- Technical Health: ${report.technical.score !== null ? report.technical.score + "%" : "N/A"} (${report.technical.summaryNote})`);
    }

    if (result.pages.length >= 2 && report) {
      console.log("\n✅ MULTI-PAGE CRAWL PROGRESS & QUALITY REPORT TEST PASSED!");
    }
  } catch (err: any) {
    console.error("Test Error:", err);
  }
}

runMultiPageTest();
