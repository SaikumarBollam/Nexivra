import { describe, expect, it } from "vitest";
import { MAX_IMAGE_BYTES, validateImageDataUrl } from "@/lib/security/media";
import { ValidationError } from "@/lib/http/errors";

function makeDataUrl(mime: string, bytes: Buffer): string {
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

describe("validateImageDataUrl", () => {
  it("accepts valid PNG magic bytes", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const result = validateImageDataUrl(makeDataUrl("image/png", png));
    expect(result.mimeType).toBe("image/png");
    expect(result.byteLength).toBe(png.byteLength);
  });

  it("accepts valid JPEG magic bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    const result = validateImageDataUrl(makeDataUrl("image/jpeg", jpeg));
    expect(result.mimeType).toBe("image/jpeg");
  });

  it("accepts valid GIF89a magic bytes", () => {
    const gif = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0]);
    const result = validateImageDataUrl(makeDataUrl("image/gif", gif));
    expect(result.mimeType).toBe("image/gif");
  });

  it("accepts valid WebP RIFF/WEBP magic bytes", () => {
    const webp = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 \x10\x00", "binary");
    const result = validateImageDataUrl(makeDataUrl("image/webp", webp));
    expect(result.mimeType).toBe("image/webp");
  });

  it("rejects spoofed MIME type (e.g., SVG/HTML bytes labeled as PNG)", () => {
    const spoofed = Buffer.from("<svg onload=alert(1)></svg>", "utf8");
    expect(() => validateImageDataUrl(makeDataUrl("image/png", spoofed))).toThrow(
      ValidationError
    );
  });

  it("rejects disallowed SVG MIME types", () => {
    const svg = Buffer.from("<svg></svg>", "utf8");
    expect(() => validateImageDataUrl(makeDataUrl("image/svg+xml", svg))).toThrow(
      ValidationError
    );
  });

  it("rejects images larger than 5 MB", () => {
    const oversized = Buffer.alloc(MAX_IMAGE_BYTES + 16);
    oversized[0] = 0x89;
    oversized[1] = 0x50;
    oversized[2] = 0x4e;
    oversized[3] = 0x47;
    oversized[4] = 0x0d;
    oversized[5] = 0x0a;
    oversized[6] = 0x1a;
    oversized[7] = 0x0a;
    expect(() => validateImageDataUrl(makeDataUrl("image/png", oversized))).toThrow(
      ValidationError
    );
  });
});
