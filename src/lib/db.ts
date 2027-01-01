import postgres from "postgres";
import {
  DEFAULT_PROFILE,
  computeAlerts,
  computeDaySummary,
  computeTagStats,
  createDemoSeed,
} from "./domain";
import {
  isSupabaseRestConfigured,
  restAddMeal,
  restAddPreset,
  restAddWorkout,
  restDeleteMeal,
  restDeletePreset,
  restDeleteWorkout,
  restEnsureCheckin,
  restGetDashboardData,
  restUpdateMeal,
  restUpdateProfile,
  restUpdateWorkout,
  restUpsertCheckin,
} from "./supabaseRest";
import type {
  DailyCheckin,
  DashboardPayload,
  DaySummary,
  Meal,
  PresetItem,
  UserProfile,
  Workout,
} from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __relliaSql: ReturnType<typeof postgres> | undefined;
  // eslint-disable-next-line no-var
  var __relliaDemoStore: ReturnType<typeof createDemoSeed> | undefined;
}

export function isSupabaseConfigured(): boolean {
  if (isSupabaseRestConfigured()) return true;
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("[PROJECT-REF]") && !url.includes("[PASSWORD]"));
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_gemini_api_key_here");
}

function isCloudflareWorkers(): boolean {
  return (
    typeof globalThis !== "undefined" &&
    "navigator" in globalThis &&
    (globalThis.navigator as { userAgent?: string } | undefined)?.userAgent === "Cloudflare-Workers"
  );
}

function getSql() {
  if (!isSupabaseConfigured()) return null;
  const onWorkers = isCloudflareWorkers();
  if (onWorkers) {
    // On Cloudflare Workers, avoid cross-request global TCP pools and skip pg_type discovery
    return postgres(process.env.DATABASE_URL!, {
      ssl: "require",
      prepare: false, // required for Supabase Transaction Pooler (port 6543)
      fetch_types: false,
      max: 1,
      connect_timeout: 12,
      idle_timeout: 5,
    });
  }
  if (!global.__relliaSql) {
    global.__relliaSql = postgres(process.env.DATABASE_URL!, {
      ssl: "require",
      prepare: false, // required for Supabase Transaction Pooler (port 6543)
      fetch_types: false,
      max: 5,
      connect_timeout: 10,
      idle_timeout: 20,
    });
  }
  return global.__relliaSql;
}

function getDemoStore() {
  if (!global.__relliaDemoStore) {
    global.__relliaDemoStore = createDemoSeed();
  }
  return global.__relliaDemoStore;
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

export async function ensureCheckinRow(date: string): Promise<void> {
  if (isSupabaseRestConfigured()) return restEnsureCheckin(date);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    if (!store.checkins.some((c) => c.log_date === date)) {
      store.checkins.push({
        log_date: date,
        health_status: "normal",
        water_ml: 0,
        sleep_hours: null,
        weight_kg: null,
        waist_cm: null,
        notes: null,
        ai_summary: null,
      });
    }
    return;
  }
  await sql`
    INSERT INTO daily_checkins (log_date)
    VALUES (${date})
    ON CONFLICT (log_date) DO NOTHING
  `;
}

export async function getDashboardData(date: string): Promise<DashboardPayload> {
  const geminiConfigured = isGeminiConfigured();
  if (isSupabaseRestConfigured()) return restGetDashboardData(date, geminiConfigured);
  const sql = getSql();

  if (!sql) {
    const store = getDemoStore();
    await ensureCheckinRow(date);
    const checkin = store.checkins.find((c) => c.log_date === date)!;
    const dayMeals = store.meals.filter((m) => m.log_date === date);
    const dayWorkouts = store.workouts.filter((w) => w.log_date === date);
    const summary = computeDaySummary(date, store.profile, checkin, dayMeals, dayWorkouts);

    const historyDates = [...new Set(store.checkins.map((c) => c.log_date))].sort();
    const history: DaySummary[] = historyDates.slice(-14).map((d) => {
      const c = store.checkins.find((x) => x.log_date === d)!;
      const ms = store.meals.filter((x) => x.log_date === d);
      const ws = store.workouts.filter((x) => x.log_date === d);
      return computeDaySummary(d, store.profile, c, ms, ws);
    });

    return {
      mode: "demo",
      gemini_configured: geminiConfigured,
      date,
      profile: store.profile,
      checkin,
      meals: dayMeals,
      workouts: dayWorkouts,
      summary,
      presets: store.presets,
      history,
      tag_stats: computeTagStats(store.meals),
      alerts: computeAlerts(summary, store.profile, dayMeals),
    };
  }

  // Supabase Postgres mode — 1 single round-trip query (fast even over WAN/Pooler)
  const bundleRows = await sql`
    SELECT json_build_object(
      'profile', (SELECT row_to_json(p) FROM user_profile p WHERE id = 1),
      'checkins', COALESCE((
        SELECT json_agg(c ORDER BY c.log_date DESC)
        FROM (
          SELECT * FROM daily_checkins
          WHERE log_date = ${date} OR log_date >= ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - INTERVAL '60 days')
          ORDER BY log_date DESC
          LIMIT 62
        ) c
      ), '[]'::json),
      'meals', COALESCE((
        SELECT json_agg(m ORDER BY m.created_at ASC)
        FROM meals m
        WHERE m.log_date = ${date} OR m.log_date >= ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - INTERVAL '60 days')
      ), '[]'::json),
      'workouts', COALESCE((
        SELECT json_agg(w ORDER BY w.created_at ASC)
        FROM workouts w
        WHERE w.log_date = ${date} OR w.log_date >= ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - INTERVAL '60 days')
      ), '[]'::json),
      'presets', COALESCE((
        SELECT json_agg(pr ORDER BY pr.kind ASC, pr.created_at ASC)
        FROM presets pr
      ), '[]'::json)
    ) AS payload
  `;

  const payload = (bundleRows[0]?.payload || {}) as {
    profile?: Record<string, unknown> | null;
    checkins?: Record<string, unknown>[];
    meals?: Record<string, unknown>[];
    workouts?: Record<string, unknown>[];
    presets?: Record<string, unknown>[];
  };

  const profileRow = payload.profile || null;
  const allCheckins = Array.isArray(payload.checkins) ? payload.checkins : [];
  const allMeals = Array.isArray(payload.meals) ? payload.meals : [];
  const allWorkouts = Array.isArray(payload.workouts) ? payload.workouts : [];
  const presetRows = Array.isArray(payload.presets) ? payload.presets : [];

  const profile: UserProfile = profileRow
    ? {
        id: num(profileRow.id, 1),
        display_name: String(profileRow.display_name || "Bạn"),
        start_weight_kg: num(profileRow.start_weight_kg, 76),
        current_weight_kg: num(profileRow.current_weight_kg, 70),
        target_weight_kg: num(profileRow.target_weight_kg, 65),
        height_cm: num(profileRow.height_cm, 172),
        bmr_kcal: num(profileRow.bmr_kcal, 1670),
        tdee_base_kcal: num(profileRow.tdee_base_kcal, 2150),
        daily_target_min: num(profileRow.daily_target_min, 1950),
        daily_target_max: num(profileRow.daily_target_max, 2100),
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

  const mapMeal = (r: Record<string, unknown>): Meal => ({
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
  });

  const mapWorkout = (r: Record<string, unknown>): Workout => ({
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
  });

  const mappedAllMeals = allMeals.map((r) => mapMeal(r));
  const mappedAllWorkouts = allWorkouts.map((r) => mapWorkout(r));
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

  const history: DaySummary[] = [...allCheckins]
    .reverse()
    .map((c) => {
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

export async function addMeal(input: Omit<Meal, "id" | "kcal_avg">): Promise<Meal> {
  if (isSupabaseRestConfigured()) return restAddMeal(input);
  const sql = getSql();
  const kcal_avg = Math.round((input.kcal_min + input.kcal_max) / 2);

  if (!sql) {
    const store = getDemoStore();
    await ensureCheckinRow(input.log_date);
    const meal: Meal = {
      ...input,
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kcal_avg,
      created_at: new Date().toISOString(),
    };
    store.meals.push(meal);
    return meal;
  }

  await ensureCheckinRow(input.log_date);
  const rows = await sql`
    INSERT INTO meals (
      log_date, meal_type, description, image_url,
      kcal_min, kcal_max, protein_g, carbs_g, fat_g,
      sodium_level, tags, ai_notes, raw_ai_json, is_edited
    ) VALUES (
      ${input.log_date}, ${input.meal_type}, ${input.description}, ${input.image_url ?? null},
      ${Math.round(input.kcal_min)}, ${Math.round(input.kcal_max)},
      ${input.protein_g}, ${input.carbs_g}, ${input.fat_g},
      ${input.sodium_level}, ${input.tags}, ${input.ai_notes ?? null},
      ${input.raw_ai_json ? JSON.stringify(input.raw_ai_json) : null},
      ${Boolean(input.is_edited)}
    )
    RETURNING *
  `;
  const r = rows[0];
  return {
    id: String(r.id),
    log_date: normDate(r.log_date),
    meal_type: String(r.meal_type) as Meal["meal_type"],
    description: String(r.description),
    image_url: r.image_url ? String(r.image_url) : null,
    kcal_min: num(r.kcal_min),
    kcal_max: num(r.kcal_max),
    kcal_avg: num(r.kcal_avg, kcal_avg),
    protein_g: num(r.protein_g),
    carbs_g: num(r.carbs_g),
    fat_g: num(r.fat_g),
    sodium_level: String(r.sodium_level) as Meal["sodium_level"],
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    ai_notes: r.ai_notes ? String(r.ai_notes) : null,
    is_edited: Boolean(r.is_edited),
  };
}

export async function updateMeal(id: string, patch: Partial<Meal>): Promise<Meal | null> {
  if (isSupabaseRestConfigured()) return restUpdateMeal(id, patch);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    const idx = store.meals.findIndex((m) => m.id === id);
    if (idx === -1) return null;
    const updated: Meal = {
      ...store.meals[idx],
      ...patch,
      is_edited: true,
    };
    updated.kcal_avg = Math.round((updated.kcal_min + updated.kcal_max) / 2);
    store.meals[idx] = updated;
    return updated;
  }

  const rows = await sql`
    UPDATE meals
    SET
      description = COALESCE(${patch.description ?? null}, description),
      meal_type = COALESCE(${patch.meal_type ?? null}, meal_type),
      image_url = COALESCE(${patch.image_url ?? null}, image_url),
      kcal_min = COALESCE(${patch.kcal_min !== undefined ? Math.round(patch.kcal_min) : null}, kcal_min),
      kcal_max = COALESCE(${patch.kcal_max !== undefined ? Math.round(patch.kcal_max) : null}, kcal_max),
      protein_g = COALESCE(${patch.protein_g ?? null}, protein_g),
      carbs_g = COALESCE(${patch.carbs_g ?? null}, carbs_g),
      fat_g = COALESCE(${patch.fat_g ?? null}, fat_g),
      sodium_level = COALESCE(${patch.sodium_level ?? null}, sodium_level),
      tags = COALESCE(${patch.tags ?? null}, tags),
      ai_notes = COALESCE(${patch.ai_notes ?? null}, ai_notes),
      is_edited = TRUE
    WHERE id = ${id}
    RETURNING *
  `;
  if (!rows[0]) return null;
  const r = rows[0];
  return {
    id: String(r.id),
    log_date: normDate(r.log_date),
    meal_type: String(r.meal_type) as Meal["meal_type"],
    description: String(r.description),
    kcal_min: num(r.kcal_min),
    kcal_max: num(r.kcal_max),
    kcal_avg: num(r.kcal_avg),
    protein_g: num(r.protein_g),
    carbs_g: num(r.carbs_g),
    fat_g: num(r.fat_g),
    sodium_level: String(r.sodium_level) as Meal["sodium_level"],
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    ai_notes: r.ai_notes ? String(r.ai_notes) : null,
    is_edited: Boolean(r.is_edited),
  };
}

export async function deleteMeal(id: string): Promise<void> {
  if (isSupabaseRestConfigured()) return restDeleteMeal(id);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    store.meals = store.meals.filter((m) => m.id !== id);
    return;
  }
  await sql`DELETE FROM meals WHERE id = ${id}`;
}

export async function addWorkout(input: Omit<Workout, "id" | "kcal_avg">): Promise<Workout> {
  if (isSupabaseRestConfigured()) return restAddWorkout(input);
  const sql = getSql();
  const kcal_avg = Math.round((input.kcal_min + input.kcal_max) / 2);

  if (!sql) {
    const store = getDemoStore();
    await ensureCheckinRow(input.log_date);
    const workout: Workout = {
      ...input,
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kcal_avg,
      created_at: new Date().toISOString(),
    };
    store.workouts.push(workout);
    return workout;
  }

  await ensureCheckinRow(input.log_date);
  const rows = await sql`
    INSERT INTO workouts (
      log_date, workout_type, source, title, video_url, image_url,
      start_time, end_time, duration_min, distance_km, steps, heart_points,
      pace, kcal_min, kcal_max, detected_date, raw_ai_json
    ) VALUES (
      ${input.log_date}, ${input.workout_type}, ${input.source}, ${input.title},
      ${input.video_url ?? null}, ${input.image_url ?? null},
      ${input.start_time ?? null}, ${input.end_time ?? null},
      ${Math.round(input.duration_min || 0)}, ${input.distance_km ?? null},
      ${input.steps ?? null}, ${input.heart_points ?? null}, ${input.pace ?? null},
      ${Math.round(input.kcal_min)}, ${Math.round(input.kcal_max)},
      ${input.detected_date ?? null},
      ${input.raw_ai_json ? JSON.stringify(input.raw_ai_json) : null}
    )
    RETURNING *
  `;
  const r = rows[0];
  return {
    id: String(r.id),
    log_date: normDate(r.log_date),
    workout_type: String(r.workout_type) as Workout["workout_type"],
    source: String(r.source) as Workout["source"],
    title: String(r.title),
    video_url: r.video_url ? String(r.video_url) : null,
    start_time: r.start_time ? String(r.start_time) : null,
    end_time: r.end_time ? String(r.end_time) : null,
    duration_min: num(r.duration_min),
    distance_km: numOrNull(r.distance_km),
    steps: numOrNull(r.steps),
    heart_points: numOrNull(r.heart_points),
    pace: r.pace ? String(r.pace) : null,
    kcal_min: num(r.kcal_min),
    kcal_max: num(r.kcal_max),
    kcal_avg: num(r.kcal_avg, kcal_avg),
    detected_date: r.detected_date ? normDate(r.detected_date) : null,
  };
}

export async function updateWorkout(id: string, patch: Partial<Workout>): Promise<Workout | null> {
  if (isSupabaseRestConfigured()) return restUpdateWorkout(id, patch);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    const idx = store.workouts.findIndex((w) => w.id === id);
    if (idx === -1) return null;
    const updated: Workout = { ...store.workouts[idx], ...patch };
    updated.kcal_avg = Math.round((updated.kcal_min + updated.kcal_max) / 2);
    store.workouts[idx] = updated;
    return updated;
  }

  const rows = await sql`
    UPDATE workouts
    SET
      log_date = COALESCE(${patch.log_date ?? null}, log_date),
      workout_type = COALESCE(${patch.workout_type ?? null}, workout_type),
      title = COALESCE(${patch.title ?? null}, title),
      video_url = COALESCE(${patch.video_url ?? null}, video_url),
      image_url = COALESCE(${patch.image_url ?? null}, image_url),
      start_time = COALESCE(${patch.start_time ?? null}, start_time),
      end_time = COALESCE(${patch.end_time ?? null}, end_time),
      duration_min = COALESCE(${patch.duration_min !== undefined ? Math.round(patch.duration_min) : null}, duration_min),
      distance_km = COALESCE(${patch.distance_km ?? null}, distance_km),
      steps = COALESCE(${patch.steps ?? null}, steps),
      heart_points = COALESCE(${patch.heart_points ?? null}, heart_points),
      pace = COALESCE(${patch.pace ?? null}, pace),
      kcal_min = COALESCE(${patch.kcal_min !== undefined ? Math.round(patch.kcal_min) : null}, kcal_min),
      kcal_max = COALESCE(${patch.kcal_max !== undefined ? Math.round(patch.kcal_max) : null}, kcal_max)
    WHERE id = ${id}
    RETURNING *
  `;
  if (!rows[0]) return null;
  const r = rows[0];
  return {
    id: String(r.id),
    log_date: normDate(r.log_date),
    workout_type: String(r.workout_type) as Workout["workout_type"],
    source: String(r.source) as Workout["source"],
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
    kcal_avg: num(r.kcal_avg),
    detected_date: r.detected_date ? normDate(r.detected_date) : null,
  };
}

export async function deleteWorkout(id: string): Promise<void> {
  if (isSupabaseRestConfigured()) return restDeleteWorkout(id);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    store.workouts = store.workouts.filter((w) => w.id !== id);
    return;
  }
  await sql`DELETE FROM workouts WHERE id = ${id}`;
}

export async function upsertCheckin(input: Partial<DailyCheckin> & { log_date: string }): Promise<DailyCheckin> {
  if (isSupabaseRestConfigured()) return restUpsertCheckin(input);
  const sql = getSql();
  await ensureCheckinRow(input.log_date);

  if (!sql) {
    const store = getDemoStore();
    const idx = store.checkins.findIndex((c) => c.log_date === input.log_date);
    const updated: DailyCheckin = {
      ...store.checkins[idx],
      ...input,
    };
    store.checkins[idx] = updated;
    if (input.weight_kg) {
      store.profile.current_weight_kg = input.weight_kg;
    }
    return updated;
  }

  const rows = await sql`
    UPDATE daily_checkins
    SET
      health_status = COALESCE(${input.health_status ?? null}, health_status),
      water_ml = COALESCE(${input.water_ml ?? null}, water_ml),
      sleep_hours = COALESCE(${input.sleep_hours ?? null}, sleep_hours),
      weight_kg = COALESCE(${input.weight_kg ?? null}, weight_kg),
      waist_cm = COALESCE(${input.waist_cm ?? null}, waist_cm),
      notes = COALESCE(${input.notes ?? null}, notes),
      ai_summary = COALESCE(${input.ai_summary ?? null}, ai_summary),
      updated_at = NOW()
    WHERE log_date = ${input.log_date}
    RETURNING *
  `;
  const r = rows[0];
  if (input.weight_kg) {
    await sql`UPDATE user_profile SET current_weight_kg = ${input.weight_kg}, updated_at = NOW() WHERE id = 1`;
    await sql`DELETE FROM body_metrics WHERE log_date = ${input.log_date}`;
    await sql`
      INSERT INTO body_metrics (log_date, weight_kg, waist_cm, notes)
      VALUES (${input.log_date}, ${input.weight_kg}, ${input.waist_cm ?? null}, ${input.notes ?? null})
    `;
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

export async function addPreset(input: Omit<PresetItem, "id">): Promise<PresetItem> {
  if (isSupabaseRestConfigured()) return restAddPreset(input);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    const preset: PresetItem = {
      ...input,
      id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    store.presets.push(preset);
    return preset;
  }
  const rows = await sql`
    INSERT INTO presets (
      kind, name, meal_type, workout_type,
      kcal_min, kcal_max, duration_min,
      protein_g, carbs_g, fat_g, sodium_level, tags, video_url
    ) VALUES (
      ${input.kind}, ${input.name}, ${input.meal_type ?? null}, ${input.workout_type ?? null},
      ${Math.round(input.kcal_min)}, ${Math.round(input.kcal_max)}, ${input.duration_min ?? null},
      ${input.protein_g ?? 0}, ${input.carbs_g ?? 0}, ${input.fat_g ?? 0},
      ${input.sodium_level || "normal"}, ${input.tags || []}, ${input.video_url ?? null}
    )
    RETURNING *
  `;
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

export async function deletePreset(id: string): Promise<void> {
  if (isSupabaseRestConfigured()) return restDeletePreset(id);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    store.presets = store.presets.filter((p) => p.id !== id);
    return;
  }
  await sql`DELETE FROM presets WHERE id = ${id}`;
}

export async function updateProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
  if (isSupabaseRestConfigured()) return restUpdateProfile(patch);
  const sql = getSql();
  if (!sql) {
    const store = getDemoStore();
    store.profile = { ...store.profile, ...patch };
    return store.profile;
  }
  const rows = await sql`
    UPDATE user_profile
    SET
      display_name = COALESCE(${patch.display_name ?? null}, display_name),
      start_weight_kg = COALESCE(${patch.start_weight_kg ?? null}, start_weight_kg),
      current_weight_kg = COALESCE(${patch.current_weight_kg ?? null}, current_weight_kg),
      target_weight_kg = COALESCE(${patch.target_weight_kg ?? null}, target_weight_kg),
      height_cm = COALESCE(${patch.height_cm ?? null}, height_cm),
      bmr_kcal = COALESCE(${patch.bmr_kcal ?? null}, bmr_kcal),
      tdee_base_kcal = COALESCE(${patch.tdee_base_kcal ?? null}, tdee_base_kcal),
      daily_target_min = COALESCE(${patch.daily_target_min ?? null}, daily_target_min),
      daily_target_max = COALESCE(${patch.daily_target_max ?? null}, daily_target_max),
      updated_at = NOW()
    WHERE id = 1
    RETURNING *
  `;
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
