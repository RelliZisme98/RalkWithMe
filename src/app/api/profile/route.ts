import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { updateProfile } from "@/lib/db";

const profileSchema = z.object({
  display_name: z.string().min(1).max(60).optional(),
  start_weight_kg: z.number().min(30).max(250).optional(),
  current_weight_kg: z.number().min(30).max(250).optional(),
  target_weight_kg: z.number().min(30).max(250).optional(),
  height_cm: z.number().min(100).max(250).optional(),
  bmr_kcal: z.number().min(800).max(4000).optional(),
  tdee_base_kcal: z.number().min(1000).max(6000).optional(),
  daily_target_min: z.number().min(800).max(5000).optional(),
  daily_target_max: z.number().min(800).max(5000).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = profileSchema.parse(body);
    const profile = await updateProfile(parsed);
    return NextResponse.json({ profile });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật mục tiêu" },
      { status: 400 }
    );
  }
}
