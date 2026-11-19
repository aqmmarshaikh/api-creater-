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
      let rawSrc = $(el).attr("src") || $(el).attr("data-src") || $(el).attr("data-lazy-src") || $(el).attr("data-original");
      if (!rawSrc || rawSrc.startsWith("data:")) {
        const srcset = $(el).attr("srcset") || $(el).attr("data-srcset");
        if (srcset) {
          const firstCandidate = srcset.split(",")[0]?.trim().split(/\s+/)[0];
          if (firstCandidate && !firstCandidate.startsWith("data:")) {
            rawSrc = firstCandidate;
          }
        }
      }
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

    // Also scan OpenGraph og:image and twitter:image banners
    $('meta[property="og:image"], meta[name="twitter:image"]').each((_, metaEl) => {
      const content = $(metaEl).attr("content");
      if (content && !content.startsWith("data:")) {
        const normalized = UrlNormalizerService.normalize(content, currentUrl);
        if (normalized && !seenImageUrls.has(normalized)) {
          seenImageUrls.add(normalized);
          images.push({
            url: normalized,
            alt: "Social Share Card",
            format: "png",
            loading: "eager",
          });
        }
      }
    });

    // 2. SVGs (Inline & named vector icons)
    const svgs: ExtractedMediaData["svgs"] = [];
    const seenSvgKeys = new Set<string>();

    $("svg").each((i, el) => {
      if (svgs.length >= 40) return false;

      const ariaLabel = $(el).attr("aria-label") || $(el).attr("aria-labelledby") || $(el).attr("title");
      const className = $(el).attr("class") || "";
      const idAttr = $(el).attr("id");

      let name = "";
      const lucideMatch = className.match(/lucide-([a-z0-9-]+)/i);
      if (lucideMatch) {
        name =
          lucideMatch[1]
            .split("-")
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ") + " Icon";
      } else if (ariaLabel && ariaLabel.trim().length > 0) {
        name = ariaLabel.trim();
      } else if (idAttr) {
        name = idAttr;
      } else {
        name = `Vector Icon ${i + 1}`;
      }

      const dedupKey = name.toLowerCase();
      if (!seenSvgKeys.has(dedupKey)) {
        seenSvgKeys.add(dedupKey);

        const rawContent = $.html(el);
        svgs.push({
          name: name.slice(0, 50),
          content: rawContent && rawContent.length < 50000 ? rawContent : undefined,
        });
      }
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
