export type HealthStatus = "normal" | "tired" | "headache" | "sick";
export type MealType = "breakfast" | "lunch" | "afternoon" | "dinner" | "snack";
export type SodiumLevel = "low" | "normal" | "high";
export type WorkoutType = "walk_run" | "emi_wong" | "cardio" | "strength" | "other";
export type WorkoutSource = "google_fit_img" | "youtube" | "manual";

export interface UserProfile {
  id: number;
  display_name: string;
  start_weight_kg: number;
  current_weight_kg: number;
  target_weight_kg: number;
  height_cm: number;
  bmr_kcal: number;
  tdee_base_kcal: number;
  daily_target_min: number;
  daily_target_max: number;
  updated_at?: string;
}

export interface DailyCheckin {
  log_date: string; // YYYY-MM-DD
  health_status: HealthStatus;
  water_ml: number;
  sleep_hours: number | null;
  weight_kg: number | null;
  waist_cm: number | null;
  notes: string | null;
  ai_summary: string | null;
  updated_at?: string;
}

export interface Meal {
  id: string;
  log_date: string;
  meal_type: MealType;
  description: string;
  image_url?: string | null;
  kcal_min: number;
  kcal_max: number;
  kcal_avg: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sodium_level: SodiumLevel;
  tags: string[];
  ai_notes?: string | null;
  raw_ai_json?: Record<string, unknown> | null;
  is_edited?: boolean;
  created_at?: string;
}

export interface Workout {
  id: string;
  log_date: string;
  workout_type: WorkoutType;
  source: WorkoutSource;
  title: string;
  video_url?: string | null;
  image_url?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  duration_min: number;
  distance_km?: number | null;
  steps?: number | null;
  heart_points?: number | null;
  pace?: string | null;
  kcal_min: number;
  kcal_max: number;
  kcal_avg: number;
  detected_date?: string | null;
  raw_ai_json?: Record<string, unknown> | null;
  created_at?: string;
}

export interface PresetItem {
  id: string;
  kind: "meal" | "workout";
  name: string;
  meal_type?: MealType | null;
  workout_type?: WorkoutType | null;
  kcal_min: number;
  kcal_max: number;
  duration_min?: number | null;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sodium_level: SodiumLevel;
  tags: string[];
  video_url?: string | null;
}

export interface DaySummary {
  log_date: string;
  health_status: HealthStatus;
  water_ml: number;
  sleep_hours: number | null;
  weight_kg: number | null;
  waist_cm: number | null;
  notes: string | null;
  ai_summary: string | null;
  in_kcal_min: number;
  in_kcal_max: number;
  in_kcal_avg: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  high_sodium_meals: number;
  out_kcal_min: number;
  out_kcal_max: number;
  out_kcal_avg: number;
  est_tdee_min: number;
  est_tdee_max: number;
  est_tdee_avg: number;
  deficit_min: number;
  deficit_max: number;
  deficit_avg: number;
  total_steps: number;
  total_distance_km: number;
  total_duration_min: number;
  total_heart_points: number;
  meal_count: number;
  workout_count: number;
}

export interface DashboardPayload {
  mode: "supabase" | "demo";
  gemini_configured: boolean;
  date: string;
  profile: UserProfile;
  checkin: DailyCheckin;
  meals: Meal[];
  workouts: Workout[];
  summary: DaySummary;
  presets: PresetItem[];
  history: DaySummary[];
  tag_stats: { tag: string; count: number; total_kcal: number }[];
  alerts: { level: "info" | "warning" | "success"; title: string; message: string }[];
}
