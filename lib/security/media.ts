import { v2 as cloudinary } from "cloudinary";
import { getEnv, isCloudinaryConfigured } from "@/lib/config/env";
import { ServiceUnavailableError, ValidationError } from "@/lib/http/errors";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

const DATA_URL_REGEX = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/;

export interface ValidatedImage {
  mimeType: AllowedImageMime;
  buffer: Buffer;
  byteLength: number;
}

function matchesMagicBytes(buffer: Buffer, mimeType: AllowedImageMime): boolean {
  if (buffer.length < 12) return false;

  switch (mimeType) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/gif":
      return (
        buffer[0] === 0x47 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x38 &&
        (buffer[4] === 0x37 || buffer[4] === 0x39) &&
        buffer[5] === 0x61
      );
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    default:
      return false;
  }
}

export function validateImageDataUrl(dataUrl: string): ValidatedImage {
  const trimmed = dataUrl.trim();
  const match = DATA_URL_REGEX.exec(trimmed);
  if (!match) {
    throw new ValidationError(
      "Unsupported image format. Only JPEG, PNG, WebP, and GIF images are allowed."
    );
  }

  const mimeType = match[1] as AllowedImageMime;
  const base64Payload = match[2].replace(/\s+/g, "");
  if (!base64Payload) {
    throw new ValidationError("Image payload is empty.");
  }

  const buffer = Buffer.from(base64Payload, "base64");
  if (buffer.byteLength === 0) {
    throw new ValidationError("Image payload could not be decoded.");
  }

  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new ValidationError("Image exceeds the maximum allowed size of 5 MB.");
  }

  if (!matchesMagicBytes(buffer, mimeType)) {
    throw new ValidationError("Image file content does not match the declared MIME type.");
  }

  return { mimeType, buffer, byteLength: buffer.byteLength };
}

export async function uploadValidatedImage(
  dataUrl: string,
  userId: string
): Promise<string> {
  const validated = validateImageDataUrl(dataUrl);

  if (!isCloudinaryConfigured()) {
    throw new ServiceUnavailableError(
      "Media storage (Cloudinary) is not configured. Please set CLOUD_NAME, API_KEY, and API_SECRET.",
      "MEDIA_NOT_CONFIGURED"
    );
  }

  const env = getEnv();
  cloudinary.config({
    cloud_name: env.CLOUD_NAME,
    api_key: env.API_KEY,
    api_secret: env.API_SECRET,
    secure: true,
  });

  const normalizedDataUrl = `data:${validated.mimeType};base64,${validated.buffer.toString("base64")}`;

  const uploadResponse = await cloudinary.uploader.upload(normalizedDataUrl, {
    folder: `nexivra/posts/${userId.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    resource_type: "image",
    allowed_formats: ["jpg", "jpeg", "png", "webp", "gif"],
    overwrite: false,
  });

  if (!uploadResponse?.secure_url) {
    throw new ServiceUnavailableError("Image upload failed to return a secure URL.");
  }

  return uploadResponse.secure_url;
}
