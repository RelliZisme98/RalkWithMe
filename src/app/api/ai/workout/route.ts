import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeWorkoutImageWithAI } from "@/lib/gemini";

const workoutAiSchema = z.object({
  image_base64: z.string().optional(),
  mime_type: z.string().optional(),
  images: z
    .array(
      z.object({
        base64: z.string().min(10),
        mime_type: z.string().default("image/jpeg"),
      })
    )
    .optional(),
  note: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = workoutAiSchema.parse(body);
    const extraImages = parsed.images?.map((img) => ({
      base64: img.base64,
      mimeType: img.mime_type,
    }));
    const firstImg = extraImages?.[0];
    const base64 = firstImg?.base64 || parsed.image_base64 || "";
    const mimeType = firstImg?.mimeType || parsed.mime_type || "image/jpeg";
    if (!base64) {
      return NextResponse.json({ error: "Vui lòng chọn ít nhất 1 ảnh Google Fit." }, { status: 400 });
    }
    const result = await analyzeWorkoutImageWithAI(base64, mimeType, parsed.note, extraImages);
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi đọc ảnh Google Fit" },
      { status: 500 }
    );
  }
}
