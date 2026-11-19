import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { chromium } from "playwright";

import { sanitizeCachedProfile } from "../src/context/auth-context.tsx";
import { SsrfGuardService } from "../src/services/crawler/ssrf-guard.service.ts";

test("REAL BROWSER — Full Browser Lifecycle & Storage Persistence Suite", async (t) => {
  // 1. Spin up an ephemeral origin server for valid browser storage origin
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(`<!DOCTYPE html>
<html>
  <head><title>TechyAPI Session Test</title></head>
  <body>
    <div id="status">Ready</div>
  </body>
</html>`);
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const testOrigin = `http://127.0.0.1:${port}`;
  const profileDir = path.join(os.tmpdir(), `techyapi-pw-profile-${Date.now()}`);

  try {
    // TEST 1: First Login - Session Profile is written to disk in real browser
    await t.test("1. First Login writes session profile to real browser storage", async () => {
      const context = await chromium.launchPersistentContext(profileDir, { headless: true });
      const page = await context.newPage();
      await page.goto(testOrigin);

      await page.evaluate(() => {
        const profile = {
          uid: "usr_real_001",
          email: "realuser@techyboy.dev",
          displayName: "Real Developer",
          role: "user",
          apiSlotLimit: 5,
        };
        localStorage.setItem("techyapi_user_profile_usr_real_001", JSON.stringify(profile));
      });

      const stored = await page.evaluate(() => {
        return localStorage.getItem("techyapi_user_profile_usr_real_001");
      });

      assert.ok(stored, "Profile must be present in browser localStorage");
      const parsed = JSON.parse(stored);
      assert.equal(parsed.email, "realuser@techyboy.dev");
      await context.close();
    });

    // TEST 2: Page Refresh - Session survives page reload
    await t.test("2. Page Refresh preserves session state in real browser", async () => {
      const context = await chromium.launchPersistentContext(profileDir, { headless: true });
      const page = await context.newPage();
      await page.goto(testOrigin);

      const beforeReload = await page.evaluate(() => {
        return localStorage.getItem("techyapi_user_profile_usr_real_001");
      });
      assert.ok(beforeReload);

      await page.reload();

      const afterReload = await page.evaluate(() => {
        return localStorage.getItem("techyapi_user_profile_usr_real_001");
      });
      assert.ok(afterReload, "Profile must remain in localStorage after browser reload");
      await context.close();
    });

    // TEST 3: Browser Restart - Complete browser process exit & re-launch restores session from disk
    await t.test("3. Real Browser Restart: Session restores from on-disk profile", async () => {
      // Launch completely new browser instance pointing to the same on-disk profile directory
      const newContext = await chromium.launchPersistentContext(profileDir, { headless: true });
      const newPage = await newContext.newPage();
      await newPage.goto(testOrigin);

      const restoredRaw = await newPage.evaluate(() => {
        return localStorage.getItem("techyapi_user_profile_usr_real_001");
      });

      assert.ok(restoredRaw, "Profile survived actual browser process restart");
      const restored = JSON.parse(restoredRaw);
      assert.equal(restored.uid, "usr_real_001");
      assert.equal(restored.email, "realuser@techyboy.dev");
      await newContext.close();
    });

    // TEST 4: Multiple Tabs Synchronization - Tab A logout notifies Tab B via storage event
    await t.test("4. Multiple Tabs: Logout in Tab A synchronizes across tabs in real browser", async () => {
      const context = await chromium.launchPersistentContext(profileDir, { headless: true });
      const tabA = await context.newPage();
      const tabB = await context.newPage();

      await tabA.goto(testOrigin);
      await tabB.goto(testOrigin);

      // Listen for storage event in Tab B
      await tabB.evaluate(() => {
        window.__loggedOutByEvent = false;
        window.addEventListener("storage", (e) => {
          if (e.key === "techyapi_logout_sync") {
            window.__loggedOutByEvent = true;
          }
        });
      });

      // Trigger logout in Tab A
      await tabA.evaluate(() => {
        localStorage.removeItem("techyapi_user_profile_usr_real_001");
        localStorage.setItem("techyapi_logout_sync", Date.now().toString());
      });

      // Give browser event loop a moment to propagate
      await new Promise((r) => setTimeout(r, 100));

      const eventFired = await tabB.evaluate(() => window.__loggedOutByEvent);
      assert.equal(eventFired, true, "Tab B must receive storage sync event from Tab A");
      await context.close();
    });

    // TEST 5: Account Switching - Isolates distinct profiles by UID
    await t.test("5. Account Switching: User B login does not leak or mix with User A", async () => {
      const context = await chromium.launchPersistentContext(profileDir, { headless: true });
      const page = await context.newPage();
      await page.goto(testOrigin);

      // Store User B
      await page.evaluate(() => {
        const profileB = {
          uid: "usr_real_002",
          email: "userB@techyboy.dev",
          displayName: "Second User",
          role: "user",
          apiSlotLimit: 5,
        };
        localStorage.setItem("techyapi_user_profile_usr_real_002", JSON.stringify(profileB));
      });

      const userA = await page.evaluate(() => localStorage.getItem("techyapi_user_profile_usr_real_001"));
      const userB = await page.evaluate(() => localStorage.getItem("techyapi_user_profile_usr_real_002"));

      // User A was deleted during logout in Test 4
      assert.equal(userA, null, "User A cache must be null after logout");
      assert.ok(userB, "User B profile must exist independently");
      assert.equal(JSON.parse(userB).email, "userB@techyboy.dev");
      await context.close();
    });

    // TEST 6: LocalStorage Tampering Defense in Real Browser
    await t.test("6. LocalStorage Tampering Defense: Injected admin role stripped in real browser", async () => {
      const context = await chromium.launchPersistentContext(profileDir, { headless: true });
      const page = await context.newPage();
      await page.goto(testOrigin);

      // Attacker executes DevTools tampering
      await page.evaluate(() => {
        const tampered = {
          uid: "usr_real_002",
          email: "userB@techyboy.dev",
          role: "admin",
          isAdmin: true,
          apiSlotLimit: 999999,
        };
        localStorage.setItem("techyapi_user_profile_usr_real_002", JSON.stringify(tampered));
      });

      const rawTampered = await page.evaluate(() => {
        return JSON.parse(localStorage.getItem("techyapi_user_profile_usr_real_002") || "{}");
      });

      // Pass through production sanitization function
      const sanitized = sanitizeCachedProfile(rawTampered, {
        uid: "usr_real_002",
        email: "userB@techyboy.dev",
      });

      assert.equal(sanitized.role, "user", "Tampered role must be stripped to 'user'");
      assert.equal(sanitized.apiSlotLimit, 10, "Tampered apiSlotLimit must be capped");
      await context.close();
    });

    // TEST 7: SSRF Browser Subrequest Protection
    await t.test("7. Headless Chromium SSRF Route Filter blocks internal subrequests", async () => {
      const browser = await chromium.launch({ headless: true });
      const page = await browser.newPage();
      const hostnameCache = new Map();

      const blockedUrls = [];

      await page.route("**/*", async (route) => {
        try {
          const reqUrl = route.request().url();
          if (reqUrl.startsWith(testOrigin)) {
            return route.continue();
          }
          const parsed = new URL(reqUrl);
          const hostname = parsed.hostname.toLowerCase().trim();

          const isSafe = await SsrfGuardService.isHostnameSafe(hostname, hostnameCache);
          if (!isSafe) {
            blockedUrls.push(reqUrl);
            return route.abort("blockedbyclient");
          }
          return route.continue();
        } catch {
          return route.abort("blockedbyclient");
        }
      });

      // Attempt to load metadata IP and localhost via fetch inside the browser
      await page.goto(testOrigin);

      await page.evaluate(async () => {
        try {
          await fetch("http://169.254.169.254/latest/meta-data");
        } catch {}
        try {
          await fetch("http://127.0.0.1:9999/admin");
        } catch {}
      });

      assert.ok(
        blockedUrls.some((u) => u.includes("169.254.169.254")),
        "Must block 169.254.169.254 subrequest"
      );
      assert.ok(
        blockedUrls.some((u) => u.includes("127.0.0.1:9999")),
        "Must block 127.0.0.1 subrequest"
      );

      await browser.close();
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(profileDir, { recursive: true, force: true });
  }
});
