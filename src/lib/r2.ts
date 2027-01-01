export interface R2BucketLike {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
  get(key: string): Promise<{
    body: ReadableStream | null;
    httpMetadata?: { contentType?: string };
    arrayBuffer(): Promise<ArrayBuffer>;
  } | null>;
  delete(key: string): Promise<void>;
}

/**
 * Safely retrieve the Cloudflare R2 binding (`IMAGES_BUCKET`) when running on
 * Cloudflare Workers via @opennextjs/cloudflare. Returns null on local Node dev
 * or when no R2 bucket is bound yet.
 */
export async function getR2Bucket(): Promise<R2BucketLike | null> {
  try {
    // Dynamic import keeps Node / local dev builds clean when OpenNext context is absent
    const mod = await import("@opennextjs/cloudflare");
    if (typeof mod.getCloudflareContext !== "function") return null;
    const ctx = await mod.getCloudflareContext({ async: true });
    const env = ctx?.env as Record<string, unknown> | undefined;
    const bucket = env?.IMAGES_BUCKET as R2BucketLike | undefined;
    if (bucket && typeof bucket.put === "function" && typeof bucket.get === "function") {
      return bucket;
    }
    return null;
  } catch {
    return null;
  }
}

export function base64ToUint8Array(dataUrlOrBase64: string): Uint8Array {
  const clean = dataUrlOrBase64.includes(",")
    ? dataUrlOrBase64.split(",")[1]
    : dataUrlOrBase64;
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
