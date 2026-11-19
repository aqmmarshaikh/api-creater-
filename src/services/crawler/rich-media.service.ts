import type { CheerioAPI } from "cheerio";
import { RichMediaVideo, RichMediaAudio, RichMediaAssetMatrix } from "@/types/snapshot";
import { UrlNormalizerService } from "./url-normalizer.service";

export class RichMediaService {
  /**
   * Extracts detailed video players, embeds, audio podcasts, and multi-format media assets
   */
  public static extract($: CheerioAPI, currentUrl: string): {
    videos: RichMediaVideo[];
    audios: RichMediaAudio[];
  } {
    const videos: RichMediaVideo[] = [];
    const audios: RichMediaAudio[] = [];
    const seenUrls = new Set<string>();

    // 1. YouTube & Vimeo & Loom & Wistia Embeds
    $("iframe[src]").each((_, el) => {
      const src = $(el).attr("src") || "";
      const title = $(el).attr("title") || undefined;

      // YouTube
      const ytMatch = src.match(/(?:youtube\.com\/(?:embed\/|v\/|watch\?v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
      if (ytMatch && !seenUrls.has(src)) {
        seenUrls.add(src);
        videos.push({
          provider: "youtube",
          url: `https://www.youtube.com/watch?v=${ytMatch[1]}`,
          embedUrl: src,
          videoId: ytMatch[1],
          title,
          sourcePageUrl: currentUrl,
        });
      }

      // Vimeo
      const vimeoMatch = src.match(/vimeo\.com\/(?:video\/)?([0-9]+)/i);
      if (vimeoMatch && !seenUrls.has(src)) {
        seenUrls.add(src);
        videos.push({
          provider: "vimeo",
          url: `https://vimeo.com/${vimeoMatch[1]}`,
          embedUrl: src,
          videoId: vimeoMatch[1],
          title,
          sourcePageUrl: currentUrl,
        });
      }

      // Loom
      if (src.includes("loom.com/embed/") && !seenUrls.has(src)) {
        seenUrls.add(src);
        videos.push({
          provider: "loom",
          url: src.replace("/embed/", "/share/"),
          embedUrl: src,
          title,
          sourcePageUrl: currentUrl,
        });
      }
    });

    // 2. HTML5 <video> elements
    $("video").each((_, el) => {
      let videoSrc = $(el).attr("src");
      if (!videoSrc) {
        videoSrc = $(el).find("source[src]").first().attr("src");
      }
      if (videoSrc) {
        const normalized = UrlNormalizerService.normalize(videoSrc, currentUrl) || videoSrc;
        if (!seenUrls.has(normalized)) {
          seenUrls.add(normalized);
          videos.push({
            provider: "html5",
            url: normalized,
            title: $(el).attr("aria-label") || "HTML5 Native Video",
            sourcePageUrl: currentUrl,
          });
        }
      }
    });

    // 3. Audio elements (<audio> and podcast links)
    $("audio, a[href$='.mp3'], a[href$='.wav'], a[href$='.ogg']").each((_, el) => {
      let audioSrc = $(el).attr("src") || $(el).attr("href");
      if (!audioSrc && $(el).is("audio")) {
        audioSrc = $(el).find("source[src]").first().attr("src");
      }
      if (audioSrc) {
        const normalized = UrlNormalizerService.normalize(audioSrc, currentUrl) || audioSrc;
        if (!seenUrls.has(normalized)) {
          seenUrls.add(normalized);
          audios.push({
            url: normalized,
            title: $(el).text().trim() || "Audio Resource",
            sourcePageUrl: currentUrl,
          });
        }
      }
    });

    return {
      videos: videos.slice(0, 15),
      audios: audios.slice(0, 10),
    };
  }

  /**
   * Aggregates media across all crawled pages into a unified matrix
   */
  public static aggregateMatrix(
    pages: Array<{
      videos?: RichMediaVideo[];
      audios?: RichMediaAudio[];
      media?: { images?: any[]; svgs?: any[] };
    }>
  ): RichMediaAssetMatrix {
    const allVideos: RichMediaVideo[] = [];
    const allAudios: RichMediaAudio[] = [];
    const seenVideoUrls = new Set<string>();
    const seenAudioUrls = new Set<string>();
    let totalImages = 0;
    let totalSvgs = 0;

    for (const page of pages) {
      totalImages += page.media?.images?.length || 0;
      totalSvgs += page.media?.svgs?.length || 0;

      for (const v of page.videos || []) {
        if (!seenVideoUrls.has(v.url)) {
          seenVideoUrls.add(v.url);
          allVideos.push(v);
        }
      }

      for (const a of page.audios || []) {
        if (!seenAudioUrls.has(a.url)) {
          seenAudioUrls.add(a.url);
          allAudios.push(a);
        }
      }
    }

    return {
      videos: allVideos.slice(0, 30),
      audios: allAudios.slice(0, 15),
      totalImagesCount: totalImages,
      totalSvgsCount: totalSvgs,
    };
  }
}
