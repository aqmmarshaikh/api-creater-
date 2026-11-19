import test from "node:test";
import assert from "node:assert/strict";
import { AdminDataService } from "../src/services/admin-data.service.ts";

test("Admin Governance: Global system flags have enterprise-safe defaults", async () => {
  const flags = await AdminDataService.getGlobalSystemFlags();
  assert.ok(typeof flags.cloneForgeEnabled === "boolean", "cloneForgeEnabled must be boolean");
  assert.ok(typeof flags.deepCrawlerEnabled === "boolean", "deepCrawlerEnabled must be boolean");
  assert.ok(typeof flags.publicSignupsEnabled === "boolean", "publicSignupsEnabled must be boolean");
  assert.ok(typeof flags.maintenanceMode === "boolean", "maintenanceMode must be boolean");
});

test("Admin Governance: Default user governance grants standard access", async () => {
  const gov = await AdminDataService.getUserGovernance("non_existent_test_user");
  assert.equal(gov.dailyCloneLimit, 10);
  assert.equal(gov.canUseCloneForge, true);
  assert.equal(gov.canUseDeepCrawler, true);
  assert.equal(gov.canUseApiKeys, true);
  assert.equal(gov.maxApiKeySlots, 5);
});

test("Admin Security: Records security threat alerts for SSRF and probes", async () => {
  await AdminDataService.recordSecurityThreat({
    type: "SSRF_PROBE",
    severity: "HIGH",
    message: "Probing internal metadata ip 169.254.169.254",
    targetUrl: "http://169.254.169.254/latest/meta-data",
    timestamp: Date.now(),
  });

  const alerts = await AdminDataService.getAlerts();
  assert.ok(Array.isArray(alerts), "Alerts must be an array");
  assert.ok(alerts.length > 0, "Alerts list should contain at least one alert");
});
