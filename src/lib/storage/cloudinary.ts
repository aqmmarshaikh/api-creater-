import crypto from "crypto";
import { CloudinaryUploadResult } from "@/types/visual-archive";

export class CloudinaryClient {
  public static isConfigured(): boolean {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
    return Boolean(cloudName && apiKey && apiSecret);
  }

  public static getCloudName(): string | null {
    return process.env.CLOUDINARY_CLOUD_NAME?.trim() || null;
  }

  /**
   * Upload an image buffer directly to Cloudinary using secure signed REST API
   * Falls back to high-res Base64 Data URI if Cloud Name is not yet provided.
   */
  public static async uploadScreenshot(
    buffer: Buffer,
    options: {
      folder?: string;
      publicId?: string;
      format?: "png" | "jpeg" | "webp";
    } = {}
  ): Promise<CloudinaryUploadResult> {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
    const format = options.format || "png";

    // Graceful fallback if credentials are incomplete
    if (!cloudName || !apiKey || !apiSecret) {
      const dataUri = `data:image/${format};base64,${buffer.toString("base64")}`;
      return {
        secureUrl: dataUri,
        thumbnailUrl: dataUri,
        publicId: options.publicId,
        width: 1920,
        height: 1080,
        bytes: buffer.length,
        format,
        isCloudinaryHosted: false,
      };
    }

    try {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const folder = options.folder || "techyboy_snapshots";
      const publicId = options.publicId || `snap_${Date.now()}`;

      // Cloudinary parameters for signature calculation in alphabetical order
      const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`;
      const signature = crypto
        .createHash("sha1")
        .update(paramsToSign + apiSecret)
        .digest("hex");

      const base64File = `data:image/${format};base64,${buffer.toString("base64")}`;

      const formData = new URLSearchParams();
      formData.append("file", base64File);
      formData.append("api_key", apiKey);
      formData.append("timestamp", timestamp);
      formData.append("folder", folder);
      formData.append("public_id", publicId);
      formData.append("signature", signature);

      const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

      const response = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`[CloudinaryClient] Upload failed HTTP ${response.status}:`, errorText);
        // Fallback to data URI on Cloudinary API failure
        const dataUri = `data:image/${format};base64,${buffer.toString("base64")}`;
        return {
          secureUrl: dataUri,
          thumbnailUrl: dataUri,
          publicId,
          width: 1920,
          height: 1080,
          bytes: buffer.length,
          format,
          isCloudinaryHosted: false,
        };
      }

      const result = await response.json();
      const secureUrl = result.secure_url as string;

      // Generate optimized thumbnail URL using Cloudinary dynamic transformations
      // c_fill,w_480,h_270,g_north -> top crop preview thumbnail
      const thumbnailUrl = secureUrl.includes("/upload/")
        ? secureUrl.replace("/upload/", "/upload/c_fill,w_480,h_270,g_north/")
        : secureUrl;

      return {
        secureUrl,
        thumbnailUrl,
        publicId: result.public_id,
        width: result.width || 1920,
        height: result.height || 1080,
        bytes: result.bytes || buffer.length,
        format: result.format || format,
        isCloudinaryHosted: true,
      };
    } catch (err) {
      console.warn("[CloudinaryClient] Network exception during upload:", err);
      const dataUri = `data:image/${format};base64,${buffer.toString("base64")}`;
      return {
        secureUrl: dataUri,
        thumbnailUrl: dataUri,
        width: 1920,
        height: 1080,
        bytes: buffer.length,
        format,
        isCloudinaryHosted: false,
      };
    }
  }
}
