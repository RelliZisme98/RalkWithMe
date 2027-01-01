import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { todayISO } from "@/lib/domain";
import { base64ToUint8Array, getR2Bucket } from "@/lib/r2";

const uploadSchema = z.object({
  image_base64: z.string().min(10),
  mime_type: z.string().default("image/jpeg"),
  folder: z.enum(["meals", "workouts"]).default("meals"),
});

const EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { image_base64, mime_type, folder } = uploadSchema.parse(body);

    const bucket = await getR2Bucket();
    if (!bucket) {
      // Graceful fallback for local dev or forks without R2 binding
      return NextResponse.json({ url: image_base64, storage: "inline" });
    }

    const bytes = base64ToUint8Array(image_base64);
    const ext = EXT_MAP[mime_type.toLowerCase()] || "jpg";
    const key = `${folder}/${todayISO()}/${crypto.randomUUID()}.${ext}`;

    await bucket.put(key, bytes, {
      httpMetadata: { contentType: mime_type },
    });

    return NextResponse.json({
      url: `/api/images/${key}`,
      key,
      storage: "r2",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi upload ảnh" },
      { status: 500 }
    );
  }
}
