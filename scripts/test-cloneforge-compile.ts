import fs from "fs";
import path from "path";
import * as ts from "typescript";
import { SinglePageHarvesterService } from "../src/services/site-cloner/single-page-harvester.service";
import { CodeSynthesizerService } from "../src/services/site-cloner/code-synthesizer.service";

const TEST_URLS = [
  "https://example.com",
  "https://react.dev",
  "https://tailwindcss.com",
];

async function verifyGeneratedFiles(domain: string, files: Record<string, string>) {
  // 1. Check required files
  const required = [
    "package.json",
    "tsconfig.json",
    "tailwind.config.ts",
    "postcss.config.js",
    "next.config.mjs",
    "HOW_TO_RUN.md",
    "README.md",
    "src/app/layout.tsx",
    "src/app/page.tsx",
    "src/app/globals.css",
    "src/components/MainContent.tsx",
    "src/components/ScopeNoticeController.tsx",
  ];

  for (const f of required) {
    if (!files[f]) {
      throw new Error(`[${domain}] Missing required file: ${f}`);
    }
  }

  // 2. Check autoprefixer in package.json
  const pkg = JSON.parse(files["package.json"]);
  if (!pkg.devDependencies?.autoprefixer) {
    throw new Error(`[${domain}] Missing autoprefixer in package.json devDependencies!`);
  }

  // 3. Parse & syntax-check all .ts and .tsx files with TypeScript compiler
  let errorCount = 0;
  for (const [filePath, content] of Object.entries(files)) {
    if (!filePath.endsWith(".ts") && !filePath.endsWith(".tsx")) continue;

    const result = ts.transpileModule(content, {
      fileName: filePath,
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.ESNext,
        strict: true,
      },
      reportDiagnostics: true,
    });

    if (result.diagnostics && result.diagnostics.length > 0) {
      for (const d of result.diagnostics) {
        const msg = ts.flattenDiagnosticMessageText(d.messageText, "\n");
        console.error(`  [TS ERROR] ${filePath}: ${msg}`);
        errorCount++;
      }
    }
  }

  if (errorCount > 0) {
    throw new Error(`[${domain}] Found ${errorCount} TypeScript/JSX syntax errors!`);
  }
}

async function main() {
  for (const url of TEST_URLS) {
    console.log(`\n==> Testing CloneForge on: ${url}`);
    try {
      const blueprint = await SinglePageHarvesterService.harvest(url);
      const codebase = await CodeSynthesizerService.synthesize(blueprint);

      await verifyGeneratedFiles(codebase.domain, codebase.files);

      // Verify previewHtml executes React components
      if (!codebase.previewHtml.includes("__cf_react_root") || !codebase.previewHtml.includes("ReactDOM.createRoot")) {
        throw new Error(`[${codebase.domain}] previewHtml missing React runtime mount!`);
      }

      // Check HOW_TO_RUN.md mentions the domain
      if (!codebase.files["HOW_TO_RUN.md"].includes(codebase.domain)) {
        throw new Error(`[${codebase.domain}] HOW_TO_RUN.md missing website-specific domain!`);
      }

      console.log(`  [PASS] ${codebase.domain}: ${codebase.stats.totalFiles} files, ${codebase.stats.componentsCount} components, 0 TS/JSX errors.`);
    } catch (err: any) {
      console.error(`  [FAIL] ${url}:`, err.message || err);
      process.exitCode = 1;
    }
  }
}

main();
