import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeWorkoutImageWithAI } from "@/lib/gemini";

const workoutAiSchema = z.object({
  image_base64: z.string().min(10),
  mime_type: z.string().min(3),
  note: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = workoutAiSchema.parse(body);
    const result = await analyzeWorkoutImageWithAI(
      parsed.image_base64,
      parsed.mime_type,
      parsed.note
    );
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi đọc ảnh Google Fit" },
      { status: 500 }
    );
  }
}
