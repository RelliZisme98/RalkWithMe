import {
  DEFAULT_PROFILE,
  computeAlerts,
  computeDaySummary,
  computeTagStats,
} from "./domain";
import type {
  DailyCheckin,
  DashboardPayload,
  DaySummary,
  Meal,
  PresetItem,
  UserProfile,
  Workout,
} from "./types";

function getSupabaseRestConfig(): { url: string; key: string } | null {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseRestConfigured(): boolean {
  return getSupabaseRestConfig() !== null;
}

async function sbRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<T> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) throw new Error("Thiếu SUPABASE_URL hoặc SUPABASE_SECRET_KEY");

  const headers: Record<string, string> = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    "Content-Type": "application/json",
  };
  if (options.prefer) headers.Prefer = options.prefer;

  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase REST lỗi (${res.status}): ${text.slice(0, 260)}`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (res.status === 204 || !contentType.includes("application/json")) {
    return [] as unknown as T;
  }
  return (await res.json()) as T;
}

function normDate(d: unknown): string {
  if (typeof d === "string") return d.slice(0, 10);
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return String(d).slice(0, 10);
}

function num(v: unknown, fallback = 0): number {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isNaN(n) ? fallback : n;
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function mapMeal(r: Record<string, unknown>): Meal {
  return {
    id: String(r.id),
    log_date: normDate(r.log_date),
    meal_type: String(r.meal_type) as Meal["meal_type"],
    description: String(r.description),
    image_url: r.image_url ? String(r.image_url) : null,
    kcal_min: num(r.kcal_min),
    kcal_max: num(r.kcal_max),
    kcal_avg: num(r.kcal_avg, Math.round((num(r.kcal_min) + num(r.kcal_max)) / 2)),
    protein_g: num(r.protein_g),
    carbs_g: num(r.carbs_g),
    fat_g: num(r.fat_g),
    sodium_level: String(r.sodium_level || "normal") as Meal["sodium_level"],
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    ai_notes: r.ai_notes ? String(r.ai_notes) : null,
    raw_ai_json: (r.raw_ai_json as Record<string, unknown>) || null,
    is_edited: Boolean(r.is_edited),
  };
}

function mapWorkout(r: Record<string, unknown>): Workout {
  return {
    id: String(r.id),
    log_date: normDate(r.log_date),
    workout_type: String(r.workout_type) as Workout["workout_type"],
    source: String(r.source || "manual") as Workout["source"],
    title: String(r.title),
    video_url: r.video_url ? String(r.video_url) : null,
    image_url: r.image_url ? String(r.image_url) : null,
    start_time: r.start_time ? String(r.start_time) : null,
    end_time: r.end_time ? String(r.end_time) : null,
    duration_min: num(r.duration_min),
    distance_km: numOrNull(r.distance_km),
    steps: numOrNull(r.steps),
    heart_points: numOrNull(r.heart_points),
    pace: r.pace ? String(r.pace) : null,
    kcal_min: num(r.kcal_min),
    kcal_max: num(r.kcal_max),
    kcal_avg: num(r.kcal_avg, Math.round((num(r.kcal_min) + num(r.kcal_max)) / 2)),
    detected_date: r.detected_date ? normDate(r.detected_date) : null,
  };
}

function minusDaysISO(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - days));
  return dt.toISOString().slice(0, 10);
}

export async function restEnsureCheckin(date: string): Promise<void> {
  await sbRequest("daily_checkins?on_conflict=log_date", {
    method: "POST",
    prefer: "resolution=ignore-duplicates,return=minimal",
    body: { log_date: date },
  });
}

export async function restGetDashboardData(
  date: string,
  geminiConfigured: boolean
): Promise<DashboardPayload> {
  const since = minusDaysISO(date, 60);

  const [profileRows, allCheckins, allMeals, allWorkouts, presetRows] = await Promise.all([
    sbRequest<Record<string, unknown>[]>("user_profile?id=eq.1&select=*"),
    sbRequest<Record<string, unknown>[]>(
      `daily_checkins?or=(log_date.eq.${date},log_date.gte.${since})&order=log_date.desc&limit=65`
    ),
    sbRequest<Record<string, unknown>[]>(
      `meals?or=(log_date.eq.${date},log_date.gte.${since})&order=created_at.asc`
    ),
    sbRequest<Record<string, unknown>[]>(
      `workouts?or=(log_date.eq.${date},log_date.gte.${since})&order=created_at.asc`
    ),
    sbRequest<Record<string, unknown>[]>("presets?order=kind.asc,created_at.asc"),
  ]);

  const pr = profileRows[0];
  const profile: UserProfile = pr
    ? {
        id: num(pr.id, 1),
        display_name: String(pr.display_name || "Bạn"),
        start_weight_kg: num(pr.start_weight_kg, 76),
        current_weight_kg: num(pr.current_weight_kg, 70),
        target_weight_kg: num(pr.target_weight_kg, 65),
        height_cm: num(pr.height_cm, 172),
        bmr_kcal: num(pr.bmr_kcal, 1670),
        tdee_base_kcal: num(pr.tdee_base_kcal, 2150),
        daily_target_min: num(pr.daily_target_min, 1950),
        daily_target_max: num(pr.daily_target_max, 2100),
      }
    : DEFAULT_PROFILE;

  const checkinRow = allCheckins.find((c) => normDate(c.log_date) === date);
  const checkin: DailyCheckin = {
    log_date: date,
    health_status: (checkinRow?.health_status || "normal") as DailyCheckin["health_status"],
    water_ml: num(checkinRow?.water_ml, 0),
    sleep_hours: numOrNull(checkinRow?.sleep_hours),
    weight_kg: numOrNull(checkinRow?.weight_kg),
    waist_cm: numOrNull(checkinRow?.waist_cm),
    notes: checkinRow?.notes ? String(checkinRow.notes) : null,
    ai_summary: checkinRow?.ai_summary ? String(checkinRow.ai_summary) : null,
  };

  const mappedAllMeals = allMeals.map(mapMeal);
  const mappedAllWorkouts = allWorkouts.map(mapWorkout);
  const meals = mappedAllMeals.filter((m) => m.log_date === date);
  const workouts = mappedAllWorkouts.filter((w) => w.log_date === date);

  const presets: PresetItem[] = presetRows.map((r) => ({
    id: String(r.id),
    kind: String(r.kind) as "meal" | "workout",
    name: String(r.name),
    meal_type: r.meal_type ? (String(r.meal_type) as PresetItem["meal_type"]) : null,
    workout_type: r.workout_type ? (String(r.workout_type) as PresetItem["workout_type"]) : null,
    kcal_min: num(r.kcal_min),
    kcal_max: num(r.kcal_max),
    duration_min: numOrNull(r.duration_min),
    protein_g: num(r.protein_g),
    carbs_g: num(r.carbs_g),
    fat_g: num(r.fat_g),
    sodium_level: String(r.sodium_level || "normal") as PresetItem["sodium_level"],
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    video_url: r.video_url ? String(r.video_url) : null,
  }));

  const summary = computeDaySummary(date, profile, checkin, meals, workouts);

  const history: DaySummary[] = [...allCheckins].reverse().map((c) => {
    const d = normDate(c.log_date);
    const dc: DailyCheckin = {
      log_date: d,
      health_status: String(c.health_status || "normal") as DailyCheckin["health_status"],
      water_ml: num(c.water_ml),
      sleep_hours: numOrNull(c.sleep_hours),
      weight_kg: numOrNull(c.weight_kg),
      waist_cm: numOrNull(c.waist_cm),
      notes: c.notes ? String(c.notes) : null,
      ai_summary: c.ai_summary ? String(c.ai_summary) : null,
    };
    return computeDaySummary(
      d,
      profile,
      dc,
      mappedAllMeals.filter((m) => m.log_date === d),
      mappedAllWorkouts.filter((w) => w.log_date === d)
    );
  });

  return {
    mode: "supabase",
    gemini_configured: geminiConfigured,
    date,
    profile,
    checkin,
    meals,
    workouts,
    summary,
    presets,
    history,
    tag_stats: computeTagStats(mappedAllMeals),
    alerts: computeAlerts(summary, profile, meals),
  };
}

export async function restAddMeal(input: Omit<Meal, "id" | "kcal_avg">): Promise<Meal> {
  await restEnsureCheckin(input.log_date);
  const rows = await sbRequest<Record<string, unknown>[]>("meals", {
    method: "POST",
    prefer: "return=representation",
    body: {
      log_date: input.log_date,
      meal_type: input.meal_type,
      description: input.description,
      image_url: input.image_url ?? null,
      kcal_min: Math.round(input.kcal_min),
      kcal_max: Math.round(input.kcal_max),
      protein_g: input.protein_g,
      carbs_g: input.carbs_g,
      fat_g: input.fat_g,
      sodium_level: input.sodium_level,
      tags: input.tags,
      ai_notes: input.ai_notes ?? null,
      raw_ai_json: input.raw_ai_json ?? null,
      is_edited: Boolean(input.is_edited),
    },
  });
  return mapMeal(rows[0]);
}

export async function restUpdateMeal(id: string, patch: Partial<Meal>): Promise<Meal | null> {
  const body: Record<string, unknown> = { is_edited: true };
  if (patch.description !== undefined) body.description = patch.description;
  if (patch.meal_type !== undefined) body.meal_type = patch.meal_type;
  if (patch.image_url !== undefined) body.image_url = patch.image_url;
  if (patch.kcal_min !== undefined) body.kcal_min = Math.round(patch.kcal_min);
  if (patch.kcal_max !== undefined) body.kcal_max = Math.round(patch.kcal_max);
  if (patch.protein_g !== undefined) body.protein_g = patch.protein_g;
  if (patch.carbs_g !== undefined) body.carbs_g = patch.carbs_g;
  if (patch.fat_g !== undefined) body.fat_g = patch.fat_g;
  if (patch.sodium_level !== undefined) body.sodium_level = patch.sodium_level;
  if (patch.tags !== undefined) body.tags = patch.tags;
  if (patch.ai_notes !== undefined) body.ai_notes = patch.ai_notes;

  const rows = await sbRequest<Record<string, unknown>[]>(`meals?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    prefer: "return=representation",
    body,
  });
  return rows[0] ? mapMeal(rows[0]) : null;
}

export async function restDeleteMeal(id: string): Promise<void> {
  await sbRequest(`meals?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function restAddWorkout(input: Omit<Workout, "id" | "kcal_avg">): Promise<Workout> {
  await restEnsureCheckin(input.log_date);
  const rows = await sbRequest<Record<string, unknown>[]>("workouts", {
    method: "POST",
    prefer: "return=representation",
    body: {
      log_date: input.log_date,
      workout_type: input.workout_type,
      source: input.source,
      title: input.title,
      video_url: input.video_url ?? null,
      image_url: input.image_url ?? null,
      start_time: input.start_time ?? null,
      end_time: input.end_time ?? null,
      duration_min: Math.round(input.duration_min || 0),
      distance_km: input.distance_km ?? null,
      steps: input.steps ?? null,
      heart_points: input.heart_points ?? null,
      pace: input.pace ?? null,
      kcal_min: Math.round(input.kcal_min),
      kcal_max: Math.round(input.kcal_max),
      detected_date: input.detected_date ?? null,
      raw_ai_json: input.raw_ai_json ?? null,
    },
  });
  return mapWorkout(rows[0]);
}

export async function restUpdateWorkout(id: string, patch: Partial<Workout>): Promise<Workout | null> {
  const body: Record<string, unknown> = {};
  if (patch.log_date !== undefined) body.log_date = patch.log_date;
  if (patch.workout_type !== undefined) body.workout_type = patch.workout_type;
  if (patch.title !== undefined) body.title = patch.title;
  if (patch.video_url !== undefined) body.video_url = patch.video_url;
  if (patch.image_url !== undefined) body.image_url = patch.image_url;
  if (patch.start_time !== undefined) body.start_time = patch.start_time;
  if (patch.end_time !== undefined) body.end_time = patch.end_time;
  if (patch.duration_min !== undefined) body.duration_min = Math.round(patch.duration_min);
  if (patch.distance_km !== undefined) body.distance_km = patch.distance_km;
  if (patch.steps !== undefined) body.steps = patch.steps;
  if (patch.heart_points !== undefined) body.heart_points = patch.heart_points;
  if (patch.pace !== undefined) body.pace = patch.pace;
  if (patch.kcal_min !== undefined) body.kcal_min = Math.round(patch.kcal_min);
  if (patch.kcal_max !== undefined) body.kcal_max = Math.round(patch.kcal_max);

  const rows = await sbRequest<Record<string, unknown>[]>(`workouts?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    prefer: "return=representation",
    body,
  });
  return rows[0] ? mapWorkout(rows[0]) : null;
}

export async function restDeleteWorkout(id: string): Promise<void> {
  await sbRequest(`workouts?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function restUpsertCheckin(
  input: Partial<DailyCheckin> & { log_date: string }
): Promise<DailyCheckin> {
  await restEnsureCheckin(input.log_date);
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.health_status !== undefined) body.health_status = input.health_status;
  if (input.water_ml !== undefined) body.water_ml = input.water_ml;
  if (input.sleep_hours !== undefined) body.sleep_hours = input.sleep_hours;
  if (input.weight_kg !== undefined) body.weight_kg = input.weight_kg;
  if (input.waist_cm !== undefined) body.waist_cm = input.waist_cm;
  if (input.notes !== undefined) body.notes = input.notes;
  if (input.ai_summary !== undefined) body.ai_summary = input.ai_summary;

  const rows = await sbRequest<Record<string, unknown>[]>(
    `daily_checkins?log_date=eq.${encodeURIComponent(input.log_date)}`,
    {
      method: "PATCH",
      prefer: "return=representation",
      body,
    }
  );
  const r = rows[0];

  if (input.weight_kg) {
    await Promise.all([
      sbRequest("user_profile?id=eq.1", {
        method: "PATCH",
        body: { current_weight_kg: input.weight_kg, updated_at: new Date().toISOString() },
      }),
      sbRequest(`body_metrics?log_date=eq.${encodeURIComponent(input.log_date)}`, {
        method: "DELETE",
      }).then(() =>
        sbRequest("body_metrics", {
          method: "POST",
          body: {
            log_date: input.log_date,
            weight_kg: input.weight_kg,
            waist_cm: input.waist_cm ?? null,
            notes: input.notes ?? null,
          },
        })
      ),
    ]);
  }

  return {
    log_date: normDate(r.log_date),
    health_status: String(r.health_status) as DailyCheckin["health_status"],
    water_ml: num(r.water_ml),
    sleep_hours: numOrNull(r.sleep_hours),
    weight_kg: numOrNull(r.weight_kg),
    waist_cm: numOrNull(r.waist_cm),
    notes: r.notes ? String(r.notes) : null,
    ai_summary: r.ai_summary ? String(r.ai_summary) : null,
  };
}

export async function restAddPreset(input: Omit<PresetItem, "id">): Promise<PresetItem> {
  const rows = await sbRequest<Record<string, unknown>[]>("presets", {
    method: "POST",
    prefer: "return=representation",
    body: {
      kind: input.kind,
      name: input.name,
      meal_type: input.meal_type ?? null,
      workout_type: input.workout_type ?? null,
      kcal_min: Math.round(input.kcal_min),
      kcal_max: Math.round(input.kcal_max),
      duration_min: input.duration_min ?? null,
      protein_g: input.protein_g ?? 0,
      carbs_g: input.carbs_g ?? 0,
      fat_g: input.fat_g ?? 0,
      sodium_level: input.sodium_level || "normal",
      tags: input.tags || [],
      video_url: input.video_url ?? null,
    },
  });
  const r = rows[0];
  return {
    id: String(r.id),
    kind: String(r.kind) as "meal" | "workout",
    name: String(r.name),
    meal_type: r.meal_type ? (String(r.meal_type) as PresetItem["meal_type"]) : null,
    workout_type: r.workout_type ? (String(r.workout_type) as PresetItem["workout_type"]) : null,
    kcal_min: num(r.kcal_min),
    kcal_max: num(r.kcal_max),
    duration_min: numOrNull(r.duration_min),
    protein_g: num(r.protein_g),
    carbs_g: num(r.carbs_g),
    fat_g: num(r.fat_g),
    sodium_level: String(r.sodium_level || "normal") as PresetItem["sodium_level"],
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    video_url: r.video_url ? String(r.video_url) : null,
  };
}

export async function restDeletePreset(id: string): Promise<void> {
  await sbRequest(`presets?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function restUpdateProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.display_name !== undefined) body.display_name = patch.display_name;
  if (patch.start_weight_kg !== undefined) body.start_weight_kg = patch.start_weight_kg;
  if (patch.current_weight_kg !== undefined) body.current_weight_kg = patch.current_weight_kg;
  if (patch.target_weight_kg !== undefined) body.target_weight_kg = patch.target_weight_kg;
  if (patch.height_cm !== undefined) body.height_cm = patch.height_cm;
  if (patch.bmr_kcal !== undefined) body.bmr_kcal = patch.bmr_kcal;
  if (patch.tdee_base_kcal !== undefined) body.tdee_base_kcal = patch.tdee_base_kcal;
  if (patch.daily_target_min !== undefined) body.daily_target_min = patch.daily_target_min;
  if (patch.daily_target_max !== undefined) body.daily_target_max = patch.daily_target_max;

  const rows = await sbRequest<Record<string, unknown>[]>("user_profile?id=eq.1", {
    method: "PATCH",
    prefer: "return=representation",
    body,
  });
  const r = rows[0];
  return {
    id: 1,
    display_name: String(r.display_name),
    start_weight_kg: num(r.start_weight_kg),
    current_weight_kg: num(r.current_weight_kg),
    target_weight_kg: num(r.target_weight_kg),
    height_cm: num(r.height_cm),
    bmr_kcal: num(r.bmr_kcal),
    tdee_base_kcal: num(r.tdee_base_kcal),
    daily_target_min: num(r.daily_target_min),
    daily_target_max: num(r.daily_target_max),
  };
}
