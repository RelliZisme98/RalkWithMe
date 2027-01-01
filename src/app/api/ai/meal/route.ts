import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeMealWithAI } from "@/lib/gemini";

const mealAiSchema = z.object({
  description: z.string().default(""),
  image_base64: z.string().nullable().optional(),
  mime_type: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = mealAiSchema.parse(body);
    if (!parsed.description.trim() && !parsed.image_base64) {
      return NextResponse.json(
        { error: "Hãy nhập mô tả món ăn hoặc chọn ảnh đồ ăn." },
        { status: 400 }
      );
    }
    const result = await analyzeMealWithAI(
      parsed.description,
      parsed.image_base64,
      parsed.mime_type
    );
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi phân tích món ăn bằng AI" },
      { status: 500 }
    );
  }
}
