import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addWorkout, deleteWorkout, updateWorkout } from "@/lib/db";

const createWorkoutSchema = z.object({
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  workout_type: z.enum(["walk_run", "emi_wong", "cardio", "strength", "other"]),
  source: z.enum(["google_fit_img", "youtube", "manual"]).default("manual"),
  title: z.string().min(1),
  video_url: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  duration_min: z.number().min(0).max(600).default(0),
  distance_km: z.number().min(0).max(200).nullable().optional(),
  steps: z.number().min(0).max(200000).nullable().optional(),
  heart_points: z.number().min(0).max(1000).nullable().optional(),
  pace: z.string().nullable().optional(),
  kcal_min: z.number().min(0).max(5000).default(0),
  kcal_max: z.number().min(0).max(5000).default(0),
  detected_date: z.string().nullable().optional(),
  raw_ai_json: z.record(z.unknown()).nullable().optional(),
});

const patchWorkoutSchema = z.object({
  id: z.string().min(1),
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  workout_type: z.enum(["walk_run", "emi_wong", "cardio", "strength", "other"]).optional(),
  title: z.string().min(1).optional(),
  video_url: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  duration_min: z.number().min(0).max(600).optional(),
  distance_km: z.number().min(0).max(200).nullable().optional(),
  steps: z.number().min(0).max(200000).nullable().optional(),
  heart_points: z.number().min(0).max(1000).nullable().optional(),
  pace: z.string().nullable().optional(),
  kcal_min: z.number().min(0).max(5000).optional(),
  kcal_max: z.number().min(0).max(5000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createWorkoutSchema.parse(body);
    const min = Math.round(Math.min(parsed.kcal_min, parsed.kcal_max));
    const max = Math.round(Math.max(parsed.kcal_min, parsed.kcal_max));
    const workout = await addWorkout({
      ...parsed,
      kcal_min: min,
      kcal_max: max,
    });
    return NextResponse.json({ workout }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể thêm buổi tập" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = patchWorkoutSchema.parse(body);
    const { id, ...rest } = parsed;
    if (rest.kcal_min !== undefined && rest.kcal_max !== undefined) {
      const min = Math.round(Math.min(rest.kcal_min, rest.kcal_max));
      const max = Math.round(Math.max(rest.kcal_min, rest.kcal_max));
      rest.kcal_min = min;
      rest.kcal_max = max;
    }
    const workout = await updateWorkout(id, rest);
    if (!workout) {
      return NextResponse.json({ error: "Không tìm thấy buổi tập" }, { status: 404 });
    }
    return NextResponse.json({ workout });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể cập nhật buổi tập" },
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
    await deleteWorkout(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể xóa buổi tập" },
      { status: 500 }
    );
  }
}
