import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addMeal, deleteMeal, updateMeal } from "@/lib/db";

const createMealSchema = z.object({
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meal_type: z.enum(["breakfast", "lunch", "afternoon", "dinner", "snack"]),
  description: z.string().min(1),
  image_url: z.string().nullable().optional(),
  kcal_min: z.number().min(0).max(10000),
  kcal_max: z.number().min(0).max(10000),
  protein_g: z.number().min(0).max(500).default(0),
  carbs_g: z.number().min(0).max(1000).default(0),
  fat_g: z.number().min(0).max(500).default(0),
  sodium_level: z.enum(["low", "normal", "high"]).default("normal"),
  tags: z.array(z.string()).default([]),
  ai_notes: z.string().nullable().optional(),
  raw_ai_json: z.record(z.unknown()).nullable().optional(),
});

const patchMealSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1).optional(),
  meal_type: z.enum(["breakfast", "lunch", "afternoon", "dinner", "snack"]).optional(),
  image_url: z.string().nullable().optional(),
  kcal_min: z.number().min(0).max(10000).optional(),
  kcal_max: z.number().min(0).max(10000).optional(),
  protein_g: z.number().min(0).max(500).optional(),
  carbs_g: z.number().min(0).max(1000).optional(),
  fat_g: z.number().min(0).max(500).optional(),
  sodium_level: z.enum(["low", "normal", "high"]).optional(),
  tags: z.array(z.string()).optional(),
  ai_notes: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createMealSchema.parse(body);
    const min = Math.round(Math.min(parsed.kcal_min, parsed.kcal_max));
    const max = Math.round(Math.max(parsed.kcal_min, parsed.kcal_max));
    const meal = await addMeal({
      ...parsed,
      kcal_min: min,
      kcal_max: max,
    });
    return NextResponse.json({ meal }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể thêm bữa ăn" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = patchMealSchema.parse(body);
    const { id, ...rest } = parsed;
    const meal = await updateMeal(id, rest);
    if (!meal) {
      return NextResponse.json({ error: "Không tìm thấy bữa ăn" }, { status: 404 });
    }
    return NextResponse.json({ meal });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật bữa ăn" },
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
    await deleteMeal(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể xóa bữa ăn" },
      { status: 500 }
    );
  }
}
