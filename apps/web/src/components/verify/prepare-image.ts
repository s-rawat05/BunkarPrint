// Shrink big phone photos before upload: long side > 3000 px or file > 8 MB → redraw on a canvas at
// ≤ 3000 px and re-encode as JPEG (quality 0.92). Re-encoding also drops EXIF metadata (incl. GPS).
// If the browser can't decode the file (e.g. HEIC on desktop Chrome) the original is sent and the
// server answers with a readable reason.

export const MAX_SIDE = 3000;
export const MAX_BYTES = 8 * 1024 * 1024;
export const JPEG_QUALITY = 0.92;

export interface PreparedImage {
  blob: Blob;
  width: number | null;
  height: number | null;
  resized: boolean;
}

type Drawable = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: Blob): Promise<Drawable | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() };
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

export function targetSize(width: number, height: number, maxSide = MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  const img = await decode(file);
  if (!img) return { blob: file, width: null, height: null, resized: false };
  const { width, height } = img;
  if (Math.max(width, height) <= MAX_SIDE && file.size <= MAX_BYTES) {
    img.release();
    return { blob: file, width, height, resized: false };
  }
  const size = targetSize(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    img.release();
    return { blob: file, width, height, resized: false };
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img.source, 0, 0, size.width, size.height);
  img.release();
  const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!out) return { blob: file, width, height, resized: false };
  const name = (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg";
  return { blob: new File([out], name, { type: "image/jpeg" }), width: size.width, height: size.height, resized: true };
}
