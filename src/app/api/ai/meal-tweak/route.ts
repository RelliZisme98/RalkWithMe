import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { updateMeal } from "@/lib/db";
import { tweakMealWithAI } from "@/lib/gemini";
import type { Meal } from "@/lib/types";

const tweakSchema = z.object({
  meal: z.object({
    id: z.string().min(1),
    log_date: z.string(),
    meal_type: z.enum(["breakfast", "lunch", "afternoon", "dinner", "snack"]),
    description: z.string().min(1),
    kcal_min: z.number(),
    kcal_max: z.number(),
    kcal_avg: z.number().optional(),
    protein_g: z.number().default(0),
    carbs_g: z.number().default(0),
    fat_g: z.number().default(0),
    sodium_level: z.enum(["low", "normal", "high"]).default("normal"),
    tags: z.array(z.string()).default([]),
  }),
  instruction: z.string().min(1).max(300),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { meal, instruction } = tweakSchema.parse(body);
    const fullMeal: Meal = {
      ...meal,
      kcal_avg: meal.kcal_avg ?? Math.round((meal.kcal_min + meal.kcal_max) / 2),
    };
    const result = await tweakMealWithAI(fullMeal, instruction);
    const updated = await updateMeal(meal.id, {
      description: result.description,
      kcal_min: result.kcal_min,
      kcal_max: result.kcal_max,
      protein_g: result.protein_g,
      carbs_g: result.carbs_g,
      fat_g: result.fat_g,
      sodium_level: result.sodium_level,
      tags: result.tags,
      ai_notes: result.ai_notes,
    });
    return NextResponse.json({ meal: updated, result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể sửa bữa ăn bằng AI" },
      { status: 500 }
    );
  }
}
