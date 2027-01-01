import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addPreset, deletePreset } from "@/lib/db";

const createPresetSchema = z.object({
  kind: z.enum(["meal", "workout"]),
  name: z.string().min(1).max(120),
  meal_type: z.enum(["breakfast", "lunch", "afternoon", "dinner", "snack"]).nullable().optional(),
  workout_type: z.enum(["walk_run", "emi_wong", "cardio", "strength", "other"]).nullable().optional(),
  kcal_min: z.number().min(0).max(5000).default(0),
  kcal_max: z.number().min(0).max(5000).default(0),
  duration_min: z.number().min(0).max(600).nullable().optional(),
  protein_g: z.number().min(0).max(500).default(0),
  carbs_g: z.number().min(0).max(1000).default(0),
  fat_g: z.number().min(0).max(500).default(0),
  sodium_level: z.enum(["low", "normal", "high"]).default("normal"),
  tags: z.array(z.string()).default([]),
  video_url: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createPresetSchema.parse(body);
    const preset = await addPreset(parsed);
    return NextResponse.json({ preset }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể lưu món quen" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Thiếu id" }, { status: 400 });
    }
    await deletePreset(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể xóa món quen" },
      { status: 500 }
    );
  }
}
