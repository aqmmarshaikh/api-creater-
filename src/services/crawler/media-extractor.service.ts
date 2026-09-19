import type { CheerioAPI } from "cheerio";
import { UrlNormalizerService } from "./url-normalizer.service";

export interface ExtractedMediaData {
  images: Array<{
    url: string;
    alt?: string;
    width?: number;
    height?: number;
    format?: string;
    loading?: "lazy" | "eager";
  }>;
  svgs: Array<{ content?: string; name?: string }>;
  videos: Array<{
    url: string;
    type?: "html5" | "youtube" | "vimeo" | "embed";
    poster?: string;
  }>;
  audios: Array<{ url: string; type?: string }>;
}

export class MediaExtractorService {
  public static extract($: CheerioAPI, currentUrl: string): ExtractedMediaData {
    // 1. Images
    const images: ExtractedMediaData["images"] = [];
    const seenImageUrls = new Set<string>();

    $("img").each((_, el) => {
      const rawSrc = $(el).attr("src") || $(el).attr("data-src");
      if (!rawSrc || rawSrc.startsWith("data:")) return;

      const normalized = UrlNormalizerService.normalize(rawSrc, currentUrl);
      if (!normalized || seenImageUrls.has(normalized)) return;
      seenImageUrls.add(normalized);

      const alt = $(el).attr("alt")?.trim();
      const width = parseInt($(el).attr("width") || "", 10) || undefined;
      const height = parseInt($(el).attr("height") || "", 10) || undefined;
      const loadingAttr = $(el).attr("loading")?.toLowerCase();
      const loading = loadingAttr === "lazy" ? "lazy" : "eager";

      // Detect format from URL extension
      let format = "unknown";
      const extMatch = normalized.match(/\.(webp|svg|png|jpe?g|gif|avif)(\?|$)/i);
      if (extMatch) {
        format = extMatch[1].toLowerCase().replace("jpeg", "jpg");
      }

      images.push({
        url: normalized,
        alt: alt || undefined,
        width,
        height,
        format,
        loading,
      });
    });

    // 2. SVGs (Inline & named icons)
    const svgs: ExtractedMediaData["svgs"] = [];
    $("svg").each((i, el) => {
      if (svgs.length >= 25) return false;
      const ariaLabel = $(el).attr("aria-label") || $(el).attr("aria-labelledby") || $(el).attr("class") || `icon_${i + 1}`;
      svgs.push({
        name: ariaLabel.slice(0, 40),
      });
    });

    // 3. Videos (HTML5, YouTube, Vimeo)
    const videos: ExtractedMediaData["videos"] = [];
    const seenVideoUrls = new Set<string>();

    // HTML5 <video>
    $("video").each((_, el) => {
      const src = $(el).attr("src") || $(el).find("source").attr("src");
      const poster = $(el).attr("poster");
      if (src) {
        const normalized = UrlNormalizerService.normalize(src, currentUrl);
        if (normalized && !seenVideoUrls.has(normalized)) {
          seenVideoUrls.add(normalized);
          videos.push({
            url: normalized,
            type: "html5",
            poster: poster ? UrlNormalizerService.normalize(poster, currentUrl) || poster : undefined,
          });
        }
      }
    });

    // YouTube & Vimeo Embeds
    $("iframe[src]").each((_, el) => {
      const src = $(el).attr("src") || "";
      if (src.includes("youtube.com/embed/") || src.includes("youtube-nocookie.com/embed/")) {
        if (!seenVideoUrls.has(src)) {
          seenVideoUrls.add(src);
          videos.push({ url: src, type: "youtube" });
        }
      } else if (src.includes("player.vimeo.com/video/")) {
        if (!seenVideoUrls.has(src)) {
          seenVideoUrls.add(src);
          videos.push({ url: src, type: "vimeo" });
        }
      }
    });

    // 4. Audios
    const audios: ExtractedMediaData["audios"] = [];
    $("audio").each((_, el) => {
      const src = $(el).attr("src") || $(el).find("source").attr("src");
      if (src) {
        const normalized = UrlNormalizerService.normalize(src, currentUrl);
        if (normalized) {
          audios.push({ url: normalized, type: $(el).find("source").attr("type") || "audio/mpeg" });
        }
      }
    });

    return {
      images: images.slice(0, 40),
      svgs: svgs.slice(0, 25),
      videos: videos.slice(0, 10),
      audios: audios.slice(0, 5),
    };
  }
}
