import { NextRequest, NextResponse } from "next/server";
import { getR2Bucket } from "@/lib/r2";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const objectKey = Array.isArray(key) ? key.join("/") : String(key || "");
    if (!objectKey || objectKey.includes("..")) {
      return NextResponse.json({ error: "Invalid key" }, { status: 400 });
    }

    const bucket = await getR2Bucket();
    if (!bucket) {
      return NextResponse.json({ error: "R2 bucket chưa được cấu hình" }, { status: 404 });
    }

    const obj = await bucket.get(objectKey);
    if (!obj) {
      return NextResponse.json({ error: "Không tìm thấy ảnh" }, { status: 404 });
    }

    const contentType = obj.httpMetadata?.contentType || "image/jpeg";
    const buffer = await obj.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tải ảnh từ R2" },
      { status: 500 }
    );
  }
}
