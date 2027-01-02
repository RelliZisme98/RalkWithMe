/**
 * Resize and compress an uploaded/pasted image file on the client
 * so it stays sharp enough for AI Vision & card thumbnails (~50-120 KB)
 * and loads quickly from Cloudflare R2 or Supabase Postgres.
 */
export function compressImageFile(file: File, maxWidth = 960, quality = 0.72): Promise<{
  dataUrl: string;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File không phải ảnh hợp lệ."));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ dataUrl: String(reader.result), mimeType: file.type || "image/jpeg" });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve({ dataUrl, mimeType: "image/jpeg" });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Parse `image_url` column safely: supports null, a single URL/dataURL string,
 * or a JSON array string of multiple URLs (zero DB schema migration required).
 */
export function parseImageUrls(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
      }
    } catch {
      // fall through as single string
    }
  }
  return [trimmed];
}

/**
 * Serialize 0, 1, or many image URLs into the `image_url` TEXT column.
 */
export function serializeImageUrls(urls: string[]): string | null {
  const clean = urls.map((u) => u.trim()).filter(Boolean);
  if (clean.length === 0) return null;
  if (clean.length === 1) return clean[0];
  return JSON.stringify(clean);
}

/**
 * Convert an image URL (either already a `data:image/...` base64 URL or a
 * saved `/api/images/...` R2 URL) into an inline base64 payload for Gemini AI.
 */
export async function urlToInlineImage(
  url: string,
  fallbackMime = "image/jpeg"
): Promise<{ base64: string; mime_type: string }> {
  if (url.startsWith("data:image/")) {
    return { base64: url, mime_type: fallbackMime };
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("Không tải lại được ảnh đã lưu để AI phân tích.");
  }
  const blob = await res.blob();
  const mime_type = blob.type || fallbackMime;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được dữ liệu ảnh."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
  return { base64: dataUrl, mime_type };
}
