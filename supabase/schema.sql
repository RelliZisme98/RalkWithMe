-- ============================================================
-- Rellia Fit (fit.rellia.org) - Supabase PostgreSQL Schema
-- Có thể chạy trực tiếp trong Supabase SQL Editor
-- hoặc mở/quản lý bằng pgAdmin4 / Navicat Premium
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Hồ sơ & mục tiêu người dùng
CREATE TABLE IF NOT EXISTS user_profile (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  display_name TEXT NOT NULL DEFAULT 'Rellia',
  start_weight_kg NUMERIC(5,2) NOT NULL DEFAULT 76.00,
  current_weight_kg NUMERIC(5,2) NOT NULL DEFAULT 70.00,
  target_weight_kg NUMERIC(5,2) NOT NULL DEFAULT 65.00,
  height_cm NUMERIC(5,1) NOT NULL DEFAULT 172.0,
  bmr_kcal INTEGER NOT NULL DEFAULT 1670,
  tdee_base_kcal INTEGER NOT NULL DEFAULT 2150,
  daily_target_min INTEGER NOT NULL DEFAULT 1950,
  daily_target_max INTEGER NOT NULL DEFAULT 2100,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Check-in từng ngày
CREATE TABLE IF NOT EXISTS daily_checkins (
  log_date DATE PRIMARY KEY,
  health_status TEXT NOT NULL DEFAULT 'normal'
    CHECK (health_status IN ('normal', 'tired', 'headache', 'sick')),
  water_ml INTEGER NOT NULL DEFAULT 0,
  sleep_hours NUMERIC(3,1),
  weight_kg NUMERIC(5,2),
  waist_cm NUMERIC(5,1),
  notes TEXT,
  ai_summary TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Các bữa ăn / món ăn
CREATE TABLE IF NOT EXISTS meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_date DATE NOT NULL REFERENCES daily_checkins(log_date) ON DELETE CASCADE,
  meal_type TEXT NOT NULL
    CHECK (meal_type IN ('breakfast', 'lunch', 'afternoon', 'dinner', 'snack')),
  description TEXT NOT NULL,
  image_url TEXT,
  kcal_min INTEGER NOT NULL DEFAULT 0 CHECK (kcal_min >= 0),
  kcal_max INTEGER NOT NULL DEFAULT 0 CHECK (kcal_max >= kcal_min),
  kcal_avg INTEGER GENERATED ALWAYS AS ((kcal_min + kcal_max) / 2) STORED,
  protein_g NUMERIC(5,1) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(5,1) NOT NULL DEFAULT 0,
  fat_g NUMERIC(5,1) NOT NULL DEFAULT 0,
  sodium_level TEXT NOT NULL DEFAULT 'normal'
    CHECK (sodium_level IN ('low', 'normal', 'high')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  ai_notes TEXT,
  raw_ai_json JSONB,
  is_edited BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meals_log_date ON meals(log_date DESC);

-- 4. Các buổi tập / Google Fit / Emi Wong
CREATE TABLE IF NOT EXISTS workouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_date DATE NOT NULL REFERENCES daily_checkins(log_date) ON DELETE CASCADE,
  workout_type TEXT NOT NULL
    CHECK (workout_type IN ('walk_run', 'emi_wong', 'cardio', 'strength', 'other')),
  source TEXT NOT NULL DEFAULT 'manual'
    CHECK (source IN ('google_fit_img', 'youtube', 'manual')),
  title TEXT NOT NULL,
  video_url TEXT,
  image_url TEXT,
  start_time TEXT,
  end_time TEXT,
  duration_min INTEGER NOT NULL DEFAULT 0,
  distance_km NUMERIC(6,2),
  steps INTEGER,
  heart_points INTEGER,
  pace TEXT,
  kcal_min INTEGER NOT NULL DEFAULT 0 CHECK (kcal_min >= 0),
  kcal_max INTEGER NOT NULL DEFAULT 0 CHECK (kcal_max >= kcal_min),
  kcal_avg INTEGER GENERATED ALWAYS AS ((kcal_min + kcal_max) / 2) STORED,
  detected_date DATE,
  raw_ai_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workouts_log_date ON workouts(log_date DESC);

-- 5. Món quen & bài tập quen (thêm nhanh 1 chạm)
CREATE TABLE IF NOT EXISTS presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('meal', 'workout')),
  name TEXT NOT NULL,
  meal_type TEXT,
  workout_type TEXT,
  kcal_min INTEGER NOT NULL DEFAULT 0,
  kcal_max INTEGER NOT NULL DEFAULT 0,
  duration_min INTEGER,
  protein_g NUMERIC(5,1) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(5,1) NOT NULL DEFAULT 0,
  fat_g NUMERIC(5,1) NOT NULL DEFAULT 0,
  sodium_level TEXT NOT NULL DEFAULT 'normal',
  tags TEXT[] NOT NULL DEFAULT '{}',
  video_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Lịch sử cân nặng & số đo vòng bụng
CREATE TABLE IF NOT EXISTS body_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_date DATE NOT NULL,
  weight_kg NUMERIC(5,2),
  waist_cm NUMERIC(5,1),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_body_metrics_log_date ON body_metrics(log_date DESC);

-- 7. View tổng hợp theo ngày (rất tiện xem trực tiếp trên pgAdmin4 / Navicat)
CREATE OR REPLACE VIEW v_daily_summary AS
SELECT
  dc.log_date,
  dc.health_status,
  dc.water_ml,
  dc.sleep_hours,
  dc.weight_kg,
  dc.waist_cm,
  COALESCE(m.meal_count, 0) AS meal_count,
  COALESCE(m.in_kcal_min, 0) AS in_kcal_min,
  COALESCE(m.in_kcal_max, 0) AS in_kcal_max,
  COALESCE(m.in_kcal_avg, 0) AS in_kcal_avg,
  COALESCE(m.protein_g, 0) AS protein_g,
  COALESCE(m.carbs_g, 0) AS carbs_g,
  COALESCE(m.fat_g, 0) AS fat_g,
  COALESCE(m.high_sodium_meals, 0) AS high_sodium_meals,
  COALESCE(w.workout_count, 0) AS workout_count,
  COALESCE(w.total_duration_min, 0) AS total_duration_min,
  COALESCE(w.total_distance_km, 0) AS total_distance_km,
  COALESCE(w.total_steps, 0) AS total_steps,
  COALESCE(w.total_heart_points, 0) AS total_heart_points,
  COALESCE(w.out_kcal_min, 0) AS out_kcal_min,
  COALESCE(w.out_kcal_max, 0) AS out_kcal_max,
  COALESCE(w.out_kcal_avg, 0) AS out_kcal_avg,
  (p.tdee_base_kcal + COALESCE(w.out_kcal_avg, 0)) AS est_tdee_avg,
  (p.tdee_base_kcal + COALESCE(w.out_kcal_avg, 0) - COALESCE(m.in_kcal_avg, 0)) AS deficit_avg,
  dc.notes,
  dc.ai_summary
FROM daily_checkins dc
CROSS JOIN (
  SELECT tdee_base_kcal FROM user_profile WHERE id = 1
) p
LEFT JOIN (
  SELECT
    log_date,
    COUNT(*) AS meal_count,
    SUM(kcal_min) AS in_kcal_min,
    SUM(kcal_max) AS in_kcal_max,
    SUM(kcal_avg) AS in_kcal_avg,
    SUM(protein_g) AS protein_g,
    SUM(carbs_g) AS carbs_g,
    SUM(fat_g) AS fat_g,
    COUNT(*) FILTER (WHERE sodium_level = 'high') AS high_sodium_meals
  FROM meals
  GROUP BY log_date
) m ON m.log_date = dc.log_date
LEFT JOIN (
  SELECT
    log_date,
    COUNT(*) AS workout_count,
    SUM(duration_min) AS total_duration_min,
    SUM(COALESCE(distance_km, 0)) AS total_distance_km,
    SUM(COALESCE(steps, 0)) AS total_steps,
    SUM(COALESCE(heart_points, 0)) AS total_heart_points,
    SUM(kcal_min) AS out_kcal_min,
    SUM(kcal_max) AS out_kcal_max,
    SUM(kcal_avg) AS out_kcal_avg
  FROM workouts
  GROUP BY log_date
) w ON w.log_date = dc.log_date
ORDER BY dc.log_date DESC;
