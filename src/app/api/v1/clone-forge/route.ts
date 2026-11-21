import { NextRequest, NextResponse } from "next/server";
import { SinglePageHarvesterService } from "@/services/site-cloner/single-page-harvester.service";
import { CodeSynthesizerService } from "@/services/site-cloner/code-synthesizer.service";
import { ZipBundlerService } from "@/services/site-cloner/zip-bundler.service";
import { GeneratedCodebase } from "@/types/site-cloner";
import { AdminDataService } from "@/services/admin-data.service";
import { getAdminAuth } from "@/lib/firebase/admin";

// Global cache for generated codebases (persistent across HMR with 24-hour expiration)
const globalStore = (globalThis as any).__codebaseCache || new Map<string, { codebase: GeneratedCodebase; expiresAt: number }>();
(globalThis as any).__codebaseCache = globalStore;
const codebaseCache: Map<string, { codebase: GeneratedCodebase; expiresAt: number }> = globalStore;

function cleanExpiredCache() {
  const now = Date.now();
  for (const [id, entry] of codebaseCache.entries()) {
    if (entry.expiresAt < now) {
      codebaseCache.delete(id);
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    cleanExpiredCache();

    // 0. Enforce Global Emergency Kill-Switches
    const flags = await AdminDataService.getGlobalSystemFlags();
    if (flags.maintenanceMode) {
      return NextResponse.json(
        { success: false, error: "Platform maintenance active. CloneForge is temporarily unavailable." },
        { status: 503 }
      );
    }
    if (!flags.cloneForgeEnabled) {
      return NextResponse.json(
        { success: false, error: "CloneForge is temporarily disabled by system administration." },
        { status: 503 }
      );
    }

    // 0.1 Enforce User-Level Governance & Session Revocation
    const authHeader = req.headers.get("authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7).trim();
      if (token) {
        try {
          const adminAuth = getAdminAuth();
          const decoded = await adminAuth.verifyIdToken(token, true);
          const governance = await AdminDataService.getUserGovernance(decoded.uid);
          if (governance.canUseCloneForge === false) {
            return NextResponse.json(
              { success: false, error: "CloneForge access has been disabled for your account by an administrator." },
              { status: 403 }
            );
          }
        } catch (authErr: any) {
          if (authErr?.code === "auth/id-token-revoked") {
            return NextResponse.json(
              { success: false, error: "Your session has been terminated by an administrator. Please sign in again." },
              { status: 401 }
            );
          }
        }
      }
    }

    const body = await req.json();
    const { url, refresh } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json({ success: false, error: "Website URL is required." }, { status: 400 });
    }

    if (url.length > 2048) {
      return NextResponse.json(
        { success: false, error: "Website URL exceeds maximum safety limit of 2,048 characters." },
        { status: 400 }
      );
    }

    // 1. Single Page Deep Reverse-Engineering Harvester
    const blueprint = await SinglePageHarvesterService.harvest(url);

    // 2. Synthesize complete Next.js 14 App Router project architecture
    const codebase = await CodeSynthesizerService.synthesize(blueprint);

    // Cache for 24 hours
    codebaseCache.set(codebase.id, {
      codebase,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    });
    (globalThis as any).__lastCodebase = codebase;

    return NextResponse.json({
      success: true,
      codebase,
      refreshed: !!refresh,
    });
  } catch (error: any) {
    console.error("[CloneForge API] Generation failed:", error);
    const isSecurityBlocked = !!error?.isSecurityBlocked;
    return NextResponse.json(
      {
        success: false,
        isSecurityBlocked,
        error: error.message || "Failed to recreate single page codebase.",
      },
      { status: isSecurityBlocked ? 422 : 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    cleanExpiredCache();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const action = searchParams.get("action");

    if (!id) {
      return NextResponse.json({ success: false, error: "Project ID is required." }, { status: 400 });
    }

    let cached = codebaseCache.get(id);
    if (!cached && (globalThis as any).__lastCodebase) {
      cached = { codebase: (globalThis as any).__lastCodebase, expiresAt: Date.now() + 86400000 };
    }

    if (!cached) {
      return NextResponse.json(
        { success: false, error: "Project not found or session expired. Please regenerate." },
        { status: 404 }
      );
    }

    const { codebase } = cached;

    // 1. Serve Standalone HTML Preview for Localhost Testing
    if (action === "preview") {
      return new NextResponse(codebase.previewHtml, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
        },
      });
    }

    // 2. Serve .ZIP Download
    if (action === "download") {
      const zipBuffer = await ZipBundlerService.bundle(codebase);
      const filename = `${codebase.domain.replace(/[^a-z0-9_-]/gi, "-")}-recreated-nextjs.zip`;

      return new NextResponse(new Uint8Array(zipBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Content-Length": zipBuffer.length.toString(),
        },
      });
    }

    // Default: return JSON data
    return NextResponse.json({
      success: true,
      codebase,
    });
  } catch (error: any) {
    console.error("[CloneForge API] GET request failed:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process request." },
      { status: 500 }
    );
  }
}
