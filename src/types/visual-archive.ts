export type ScreenshotQuality = "standard" | "4k";
export type VisualFormat = "png" | "jpeg" | "webp";

export interface CaptureVisualOptions {
  fullPage?: boolean;
  quality?: ScreenshotQuality; // standard (1080p scale: 1), 4k (scale: 2)
  format?: VisualFormat;
  generatePdf?: boolean;
  waitForTimeoutMs?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  pageId?: string;
  pageUrl?: string;
}

export interface VisualArchiveRecord {
  id: string;
  userId: string;
  snapshotId: string;
  pageId?: string;
  pageUrl?: string;
  url: string;
  domain: string;
  pageTitle?: string;
  screenshotUrl: string; // Cloudinary CDN URL or data URI fallback
  thumbnailUrl?: string; // Cloudinary auto-scaled thumbnail
  pdfBase64?: string; // Downloadable archival PDF
  width: number;
  height: number;
  bytes: number;
  format: string;
  quality: ScreenshotQuality;
  isCloudinaryHosted: boolean;
  cloudinaryPublicId?: string;
  capturedAt: number;
}

export interface CloudinaryUploadResult {
  secureUrl: string;
  thumbnailUrl: string;
  publicId?: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
  isCloudinaryHosted: boolean;
}
