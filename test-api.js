/**
 * TechyBoy API Gateway - Node.js Test Script
 * 
 * Usage:
 *   node test-api.js YOUR_API_KEY [BASE_URL]
 * 
 * Example:
 *   node test-api.js TB_live_8f3b19c2... http://localhost:3000
 */

const apiKey = process.argv[2] || process.env.TB_API_KEY || "YOUR_API_KEY_HERE";
const baseUrl = (process.argv[3] || process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");

if (!apiKey || apiKey === "YOUR_API_KEY_HERE") {
  console.error("\n❌ Error: Please provide an API key.");
  console.log("Usage: node test-api.js <TB_live_YOUR_API_KEY> [http://localhost:3000]\n");
  process.exit(1);
}

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  cyan: "\x1b[36m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
};

async function testEndpoint(name, path, method = "GET", body = null) {
  const url = `${baseUrl}${path}`;
  console.log(`\n--------------------------------------------------`);
  console.log(`${colors.bold}🔍 Testing: ${name}${colors.reset}`);
  console.log(`${colors.dim}${method} ${url}${colors.reset}`);

  const startTime = Date.now();
  const headers = {
    "X-API-Key": apiKey,
    "Content-Type": "application/json",
  };

  try {
    const options = { method, headers };
    if (body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const latency = Date.now() - startTime;
    const data = await response.json().catch(() => null);

    const statusColor = response.ok ? colors.green : colors.red;
    console.log(`Status: ${statusColor}${response.status} ${response.statusText}${colors.reset} (${latency}ms)`);

    // Quota Headers
    const quotaLimit = response.headers.get("X-API-Quota-Limit");
    const quotaUsed = response.headers.get("X-API-Quota-Used");
    const quotaRemaining = response.headers.get("X-API-Quota-Remaining");

    if (quotaRemaining !== null) {
      console.log(`${colors.cyan}Quota Status:${colors.reset} Used ${quotaUsed}/${quotaLimit} (${quotaRemaining} remaining)`);
    }

    console.log(`\nResponse Data:`);
    console.log(JSON.stringify(data, null, 2));
    return { ok: response.ok, status: response.status, data };
  } catch (err) {
    console.error(`❌ Request failed: ${err.message}`);
    return { ok: false, error: err.message };
  }
}

async function runAllTests() {
  console.log(`${colors.bold}${colors.cyan}==================================================`);
  console.log(`🚀 TechyBoy API Tester`);
  console.log(`Target Base URL: ${baseUrl}`);
  console.log(`API Key: ${apiKey.substring(0, 12)}...${apiKey.slice(-4)}`);
  console.log(`==================================================${colors.reset}`);

  // 1. Check System Health
  await testEndpoint("1. Platform Health Check (Public)", "/api/health", "GET");

  // 2. Verify API Key & Gateway Quota
  await testEndpoint("2. Gateway Auth Verification", "/api/v1/test/auth", "GET");

  // 3. Get Website Metadata & AI Summary
  await testEndpoint("3. Bound Website Overview", "/api/v1/website", "GET");

  // 4. Get Crawled Pages List
  await testEndpoint("4. Crawled Pages List", "/api/v1/pages", "GET");

  // 5. Ask Grounded AI Question
  await testEndpoint(
    "5. AI Q&A Grounded Query",
    "/api/v1/ask",
    "POST",
    { question: "What is the main topic and purpose of this website?" }
  );

  // 6. Gemini Gateway Telemetry & Proxy Call
  await testEndpoint(
    "6. Gemini Gateway Proxy & Telemetry",
    "/api/v1/ai/gemini",
    "POST",
    {
      model: "gemini-1.5-flash",
      prompt: "Hello Gemini Gateway, state your status in 5 words."
    }
  );

  console.log(`\n${colors.bold}${colors.green}==================================================`);
  console.log(`✅ API Test Suite Completed.`);
  console.log(`==================================================${colors.reset}\n`);
}

runAllTests();
