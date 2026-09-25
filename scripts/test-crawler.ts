import { CrawlerService } from "../src/services/crawler.service";

async function runTest() {
  console.log("=== STARTING MULTI-PAGE CRAWLER VERIFICATION TEST ===");
  const testUrl = "https://quotes.toscrape.com";
  console.log(`Target URL: ${testUrl}`);

  try {
    const result = await CrawlerService.crawlWebsite(testUrl, "test_user", 8);

    console.log("\n=== CRAWL COMPLETED SUCCESSFULLY ===");
    console.log(`Snapshot ID: ${result.snapshot.id}`);
    console.log(`Domain: ${result.snapshot.domain}`);
    console.log(`Total Pages Processed: ${result.pages.length}`);
    console.log(`Snapshot Status: ${result.snapshot.status}`);

    console.log("\n=== PAGES DETAILED BREAKDOWN ===");
    for (const page of result.pages) {
      console.log(`- Page URL: ${page.url}`);
      console.log(`  Title: ${page.title}`);
      console.log(`  Page Type: ${page.pageType} (${page.pageTypeConfidence})`);
      console.log(`  HTTP Status: ${page.httpStatus}`);
      console.log(`  Headings Count: ${page.content?.headings?.length || 0}`);
      console.log(`  Paragraphs Count: ${page.content?.paragraphs?.length || 0}`);
      console.log(`  Internal Links Discovered: ${page.content?.links?.filter(l => l.internal).length || 0}`);
    }

    if (result.pages.length >= 2) {
      console.log(`\n✅ MULTI-PAGE CRAWL PASSED! Crawled ${result.pages.length} pages (previously was stuck at 1)!`);
    } else {
      console.log(`\n⚠️ Crawled ${result.pages.length} page(s).`);
    }
  } catch (err: any) {
    console.error("Crawler Test Error:", err);
  }
}

runTest();
