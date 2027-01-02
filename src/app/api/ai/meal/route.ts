import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeMealWithAI } from "@/lib/gemini";

const mealAiSchema = z.object({
  description: z.string().default(""),
  image_base64: z.string().nullable().optional(),
  mime_type: z.string().nullable().optional(),
  images: z
    .array(
      z.object({
        base64: z.string().min(10),
        mime_type: z.string().default("image/jpeg"),
      })
    )
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = mealAiSchema.parse(body);
    const hasImages =
      Boolean(parsed.image_base64) || Boolean(parsed.images && parsed.images.length > 0);
    if (!parsed.description.trim() && !hasImages) {
      return NextResponse.json(
        { error: "Hãy nhập mô tả món ăn hoặc chọn ảnh đồ ăn." },
        { status: 400 }
      );
    }
    const extraImages = parsed.images?.map((img) => ({
      base64: img.base64,
      mimeType: img.mime_type,
    }));
    const result = await analyzeMealWithAI(
      parsed.description,
      parsed.image_base64,
      parsed.mime_type,
      extraImages
    );
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi phân tích món ăn bằng AI" },
      { status: 500 }
    );
  }
}
