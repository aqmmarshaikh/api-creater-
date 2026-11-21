import test from "node:test";
import assert from "node:assert";
import { POST as cloneForgePost } from "../src/app/api/v1/clone-forge/route.ts";
import { POST as crawlPost } from "../src/app/api/websites/crawl/route.ts";
import { POST as qaPost } from "../src/app/api/ai/qa/route.ts";
import { POST as webhookPost } from "../src/app/api/v1/webhooks/route.ts";
import { POST as schedulePost } from "../src/app/api/v1/schedules/route.ts";
import { NextRequest } from "next/server";

test("Input Limits: CloneForge rejects oversized URL (>2048 chars) with 400", async () => {
  const hugeUrl = "https://example.com/" + "a".repeat(2050);
  const req = new NextRequest("http://localhost:3000/api/v1/clone-forge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: hugeUrl }),
  });

  const res = await cloneForgePost(req);
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.strictEqual(data.success, false);
  assert.ok(data.error.includes("2,048 characters"));
});

test("Input Limits: Crawler rejects oversized URL and oversized apiName with 400", async () => {
  const hugeUrl = "https://example.com/" + "b".repeat(2050);
  const req1 = new NextRequest("http://localhost:3000/api/websites/crawl", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: hugeUrl }),
  });
  const res1 = await crawlPost(req1);
  assert.strictEqual(res1.status, 400);

  const hugeName = "x".repeat(105);
  const req2 = new NextRequest("http://localhost:3000/api/websites/crawl", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://example.com", apiName: hugeName }),
  });
  const res2 = await crawlPost(req2);
  assert.strictEqual(res2.status, 400);
  const data2 = await res2.json();
  assert.ok(data2.error.includes("100 characters"));
});

test("Input Limits: AI Q&A rejects oversized question (>1000 chars) with 400", async () => {
  const hugeQuestion = "Why is this " + "q".repeat(1100);
  const req = new NextRequest("http://localhost:3000/api/ai/qa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ snapshotId: "snap_123", question: hugeQuestion }),
  });

  const res = await qaPost(req);
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.strictEqual(data.success, false);
  assert.strictEqual(data.error.type, "QuestionTooLong");
});

test("Input Limits: Webhooks rejects oversized URL (>2048 chars) with 400", async () => {
  const hugeUrl = "https://discord.com/api/webhooks/" + "w".repeat(2050);
  const req = new NextRequest("http://localhost:3000/api/v1/webhooks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: "user_123", url: hugeUrl }),
  });

  const res = await webhookPost(req);
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.strictEqual(data.success, false);
  assert.ok(data.error.message.includes("2,048 characters"));
});

test("Input Limits: Schedules rejects oversized targetUrl (>2048 chars) with 400", async () => {
  const hugeUrl = "https://example.com/" + "s".repeat(2050);
  const req = new NextRequest("http://localhost:3000/api/v1/schedules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: "user_123", targetUrl: hugeUrl }),
  });

  const res = await schedulePost(req);
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.strictEqual(data.success, false);
  assert.ok(data.error.message.includes("2,048 characters"));
});
