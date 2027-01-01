import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { upsertCheckin } from "@/lib/db";

const checkinSchema = z.object({
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  health_status: z.enum(["normal", "tired", "headache", "sick"]).optional(),
  water_ml: z.number().min(0).max(15000).optional(),
  sleep_hours: z.number().min(0).max(24).nullable().optional(),
  weight_kg: z.number().min(30).max(250).nullable().optional(),
  waist_cm: z.number().min(40).max(200).nullable().optional(),
  notes: z.string().nullable().optional(),
  ai_summary: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = checkinSchema.parse(body);
    const checkin = await upsertCheckin(parsed);
    return NextResponse.json({ checkin });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể lưu check-in" },
      { status: 400 }
    );
  }
}
