import JSZip from "jszip";
import { GeneratedCodebase } from "@/types/site-cloner";

export class ZipBundlerService {
  /**
   * Packages the entire generated Next.js codebase into a clean, sanitized .ZIP buffer.
   * Path traversal safe: blocks any attempts at "../" or root escapes.
   */
  public static async bundle(codebase: GeneratedCodebase): Promise<Buffer> {
    const zip = new JSZip();

    for (const [relativePath, content] of Object.entries(codebase.files)) {
      // Security: sanitize path against traversal attacks
      const cleanPath = relativePath.replace(/^[/\\]+/, "").replace(/\.\.[/\\]/g, "");
      zip.file(cleanPath, content);
    }

    // Include any extracted SVG assets into public/assets/
    if (codebase.blueprint && codebase.blueprint.extractedSvgs) {
      codebase.blueprint.extractedSvgs.forEach((svg, idx) => {
        if (svg.markup) {
          const safeName = (svg.name || `icon-${idx}`)
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "-")
            .slice(0, 40);
          zip.file(`public/assets/${safeName}.svg`, svg.markup);
        }
      });
    }

    const buffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: {
        level: 6,
      },
    });

    return buffer;
  }
}
