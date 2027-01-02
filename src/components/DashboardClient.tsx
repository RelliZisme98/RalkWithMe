"use client";

import { useState, useCallback, useEffect } from "react";
import {
  Flame,
  Footprints,
  Plus,
  Settings,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sun,
  Scale,
  Trash2,
  Pencil,
  ExternalLink,
  BarChart3,
  LayoutDashboard,
  AlertTriangle,
  Info,
  CheckCircle2,
  Database,
  Sparkles,
  Utensils,
  Activity,
  Camera,
  Check,
  Dumbbell,
  CalendarCheck2,
  X,
  Loader2,
  Wand2,
} from "lucide-react";
import {
  HEALTH_STATUS_LABELS,
  MEAL_TYPE_LABELS,
  formatDateVN,
  formatNumber,
  todayISO,
} from "@/lib/domain";
import { parseImageUrls } from "@/lib/imageUtils";
import type { DashboardPayload, HealthStatus, Meal, PresetItem, Workout } from "@/lib/types";
import MealModal from "./MealModal";
import WorkoutModal from "./WorkoutModal";
import SettingsModal from "./SettingsModal";
import AnalyticsCharts from "./AnalyticsCharts";
import CheckinCalendar from "./CheckinCalendar";

interface DashboardClientProps {
  initialData: DashboardPayload;
}

type NavSection = "overview" | "meals" | "workouts" | "calendar" | "analytics";

function shiftDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export default function DashboardClient({ initialData }: DashboardClientProps) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [section, setSection] = useState<NavSection>("overview");
  const [loading, setLoading] = useState(false);
  const [showMealModal, setShowMealModal] = useState(false);
  const [mealAutoPhoto, setMealAutoPhoto] = useState(false);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [showWorkoutModal, setShowWorkoutModal] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [weightSaved, setWeightSaved] = useState(false);
  const [lightbox, setLightbox] = useState<{ urls: string[]; index: number; alt: string } | null>(null);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [tweakMealId, setTweakMealId] = useState<string | null>(null);
  const [tweakText, setTweakText] = useState("");
  const [tweakingMeal, setTweakingMeal] = useState(false);

  const [weightInput, setWeightInput] = useState(
    initialData.checkin.weight_kg ? String(initialData.checkin.weight_kg) : ""
  );
  const [waistInput, setWaistInput] = useState(
    initialData.checkin.waist_cm ? String(initialData.checkin.waist_cm) : ""
  );

  useEffect(() => {
    setDarkMode(document.documentElement.classList.contains("dark"));
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (next) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("rellia-theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("rellia-theme", "light");
    }
  };

  const refresh = useCallback(async (targetDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?date=${targetDate}`, { cache: "no-store" });
      if (!res.ok) return;
      const next: DashboardPayload = await res.json();
      setData(next);
      setWeightInput(next.checkin.weight_kg ? String(next.checkin.weight_kg) : "");
      setWaistInput(next.checkin.waist_cm ? String(next.checkin.waist_cm) : "");
    } finally {
      setLoading(false);
    }
  }, []);

  const updateCheckin = async (patch: Record<string, unknown>) => {
    await fetch("/api/checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ log_date: data.date, ...patch }),
    });
    await refresh(data.date);
  };

  const handleSaveMorningWeight = async () => {
    const w = weightInput ? Number(weightInput) : null;
    const wa = waistInput ? Number(waistInput) : null;
    if (!w && !wa) return;
    await updateCheckin({
      ...(w ? { weight_kg: w } : {}),
      ...(wa ? { waist_cm: wa } : {}),
    });
    setWeightSaved(true);
    setTimeout(() => setWeightSaved(false), 2200);
  };

  const handleQuickAddPreset = async (preset: PresetItem) => {
    if (preset.kind === "meal") {
      await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          log_date: data.date,
          meal_type: preset.meal_type || "snack",
          description: preset.name,
          kcal_min: preset.kcal_min,
          kcal_max: preset.kcal_max,
          protein_g: preset.protein_g,
          carbs_g: preset.carbs_g,
          fat_g: preset.fat_g,
          sodium_level: preset.sodium_level,
          tags: preset.tags,
        }),
      });
    } else {
      await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          log_date: data.date,
          workout_type: preset.workout_type || "emi_wong",
          source: preset.video_url ? "youtube" : "manual",
          title: preset.name,
          video_url: preset.video_url || null,
          duration_min: preset.duration_min || 30,
          kcal_min: preset.kcal_min,
          kcal_max: preset.kcal_max,
        }),
      });
    }
    await refresh(data.date);
  };

  const handleDeleteMeal = async (id: string) => {
    await fetch(`/api/meals?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh(data.date);
  };

  const handleDeleteWorkout = async (id: string) => {
    await fetch(`/api/workouts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh(data.date);
  };

  const handleDeletePreset = async (id: string) => {
    await fetch(`/api/presets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh(data.date);
  };

  const handleGenerateDailySummary = async () => {
    setGeneratingSummary(true);
    try {
      const res = await fetch("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: data.date }),
      });
      if (res.ok) {
        await refresh(data.date);
      }
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handleTweakMeal = async (meal: Meal) => {
    if (!tweakText.trim()) return;
    setTweakingMeal(true);
    try {
      const res = await fetch("/api/ai/meal-tweak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meal, instruction: tweakText.trim() }),
      });
      if (res.ok) {
        setTweakMealId(null);
        setTweakText("");
        await refresh(data.date);
      }
    } finally {
      setTweakingMeal(false);
    }
  };

  const { profile, summary, checkin, meals, workouts, presets, alerts, history, tag_stats } = data;
  const remainingMin = profile.daily_target_min - summary.in_kcal_max;
  const remainingMax = profile.daily_target_max - summary.in_kcal_min;
  const totalToLose = Math.max(0.1, profile.start_weight_kg - profile.target_weight_kg);
  const lostSoFar = Math.max(0, profile.start_weight_kg - profile.current_weight_kg);
  const progressPct = Math.min(100, Math.round((lostSoFar / totalToLose) * 100));

  const mealPresets = presets.filter((p) => p.kind === "meal");
  const workoutPresets = presets.filter((p) => p.kind === "workout");

  const prevWeightEntry = [...history]
    .reverse()
    .find((h) => h.log_date < data.date && h.weight_kg !== null);
  const weightDelta =
    checkin.weight_kg !== null && prevWeightEntry?.weight_kg
      ? Number((checkin.weight_kg - prevWeightEntry.weight_kg).toFixed(1))
      : null;

  const mealTypeAccent: Record<string, string> = {
    breakfast: "border-l-amber-400",
    lunch: "border-l-emerald-500",
    afternoon: "border-l-sky-400",
    dinner: "border-l-indigo-500",
    snack: "border-l-purple-400",
  };

  const navItems: { id: NavSection; label: string; icon: typeof LayoutDashboard; badge?: string | number }[] = [
    { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
    { id: "calendar", label: "Lịch check-in", icon: CalendarCheck2 },
    { id: "meals", label: "Bữa ăn", icon: Utensils, badge: summary.meal_count || undefined },
    { id: "workouts", label: "Tập luyện", icon: Dumbbell, badge: summary.workout_count || undefined },
    { id: "analytics", label: "Biểu đồ & PT", icon: BarChart3 },
  ];

  const sectionMeta: Record<NavSection, { title: string; subtitle: string }> = {
    overview: {
      title: "Tổng quan ngày",
      subtitle: `${formatDateVN(data.date)} · Mục tiêu ${profile.target_weight_kg} kg`,
    },
    calendar: {
      title: "Lịch check-in & Streak",
      subtitle: "Theo dõi chuỗi ngày giữ nhịp để tiếp động lực mỗi ngày",
    },
    meals: {
      title: "Quản lý bữa ăn",
      subtitle: `Đã nạp ~${formatNumber(summary.in_kcal_avg)} kcal · P ${summary.protein_g}g · C ${summary.carbs_g}g · F ${summary.fat_g}g`,
    },
    workouts: {
      title: "Tập luyện & Google Fit",
      subtitle: `${summary.total_duration_min} phút · ${summary.total_heart_points} điểm nhịp tim · ~${formatNumber(summary.out_kcal_avg)} kcal`,
    },
    analytics: {
      title: "Biểu đồ & phân tích chi tiết",
      subtitle: "Đánh giá năng lượng, vận động, cân nặng & macro theo 7 / 14 / 30 ngày",
    },
  };

  return (
    <div className="min-h-screen bg-slate-100/80 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        {/* Brand */}
        <div className="px-5 h-16 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">Rellia Fit</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              ralk.rellia.org
            </div>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      active
                        ? "bg-emerald-200/70 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                        : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => setShowSettings(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition"
            >
              <Settings className="w-4 h-4 shrink-0" />
              Cài đặt mục tiêu
            </button>
          </div>
        </nav>

        {/* Bottom Status & Theme */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                data.mode === "supabase"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                  : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
              }`}
            >
              <Database className="w-2.5 h-2.5" />
              {data.mode === "supabase" ? "Supabase" : "Demo"}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                data.gemini_configured
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                  : "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
              }`}
            >
              <Sparkles className="w-2.5 h-2.5" />
              {data.gemini_configured ? "AI sẵn sàng" : "AI fallback"}
            </span>
          </div>

          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? "Giao diện sáng" : "Giao diện tối"}
            </span>
          </button>
          <div className="text-[10px] text-slate-400 text-center">
            ralk.rellia.org (running + walking)
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 lg:hidden mb-0.5">
                <Flame className="w-4 h-4 text-emerald-500" />
                <span className="font-bold text-sm text-slate-900 dark:text-slate-100">Rellia Fit</span>
              </div>
              <h1 className="hidden lg:block font-bold text-slate-900 dark:text-slate-100 text-lg leading-tight truncate">
                {sectionMeta[section].title}
              </h1>
              <p className="hidden lg:block text-xs text-slate-500 dark:text-slate-400 truncate">
                {sectionMeta[section].subtitle}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Date Switcher */}
              <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-0.5">
                <button
                  onClick={() => refresh(shiftDate(data.date, -1))}
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  title="Ngày trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={data.date}
                  onChange={(e) => e.target.value && refresh(e.target.value)}
                  className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 px-1.5 py-1 bg-transparent focus:outline-none cursor-pointer"
                />
                <button
                  onClick={() => refresh(shiftDate(data.date, 1))}
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                  title="Ngày sau"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              {data.date !== todayISO() ? (
                <button
                  onClick={() => refresh(todayISO())}
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900 px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800"
                  title={`Quay về ngày hiện tại (${formatDateVN(todayISO())})`}
                >
                  ↺ Về hôm nay ({formatDateVN(todayISO()).slice(0, 5)})
                </button>
              ) : (
                <span className="hidden sm:inline-flex text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-1 rounded-lg border border-emerald-200/70 dark:border-emerald-800/70">
                  Hôm nay
                </span>
              )}
              <button
                onClick={toggleTheme}
                className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-amber-300"
                title="Đổi giao diện"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setShowSettings(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Cài đặt"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className={`flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-12 space-y-5 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
          {/* Demo Banner */}
          {data.mode === "demo" && (
            <div className="bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              Đang hiển thị <strong>dữ liệu mẫu</strong>. Chạy <code className="bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded">supabase/schema.sql</code> và điền <code className="bg-amber-100 dark:bg-amber-900 px-1 py-0.5 rounded">DATABASE_URL</code> để lưu thật.
            </div>
          )}

          {/* ================= OVERVIEW SECTION ================= */}
          {section === "overview" && (
            <div className="space-y-5">
              {/* Smart Alerts */}
              {alerts.length > 0 && (
                <div className="space-y-2">
                  {alerts.map((a, idx) => {
                    const style =
                      a.level === "warning"
                        ? "bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800 text-orange-800 dark:text-orange-200"
                        : a.level === "success"
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                          : "bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200";
                    const Icon =
                      a.level === "warning" ? AlertTriangle : a.level === "success" ? CheckCircle2 : Info;
                    return (
                      <div key={idx} className={`border rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs ${style}`}>
                        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">{a.title}:</span> {a.message}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  onClick={() => setSection("meals")}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 rounded-2xl p-4 shadow-sm transition"
                >
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-emerald-500" />
                    Đã nạp ({summary.meal_count} bữa)
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                    {formatNumber(summary.in_kcal_avg)} <span className="text-xs font-normal text-slate-400">kcal</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Biên: {formatNumber(summary.in_kcal_min)} – {formatNumber(summary.in_kcal_max)}
                  </div>
                </button>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Dư địa còn lại</div>
                  <div
                    className={`text-xl sm:text-2xl font-bold mt-1.5 ${
                      remainingMax >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {remainingMax >= 0
                      ? formatNumber(Math.max(0, Math.round((remainingMin + remainingMax) / 2)))
                      : "Chạm trần"}
                    {remainingMax >= 0 && <span className="text-xs font-normal text-slate-400"> kcal</span>}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Mốc ngày: {formatNumber(profile.daily_target_min)}–{formatNumber(profile.daily_target_max)}
                  </div>
                </div>

                <button
                  onClick={() => setSection("workouts")}
                  className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-2xl p-4 shadow-sm transition"
                >
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Footprints className="w-3.5 h-3.5 text-indigo-500" />
                    Vận động ({summary.workout_count} buổi)
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
                    {formatNumber(summary.out_kcal_avg)} <span className="text-xs font-normal text-slate-400">kcal</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {summary.total_steps > 0 ? `${formatNumber(summary.total_steps)} bước · ` : ""}
                    {summary.total_distance_km > 0
                      ? `${summary.total_distance_km} km`
                      : `${summary.total_duration_min} phút`}
                  </div>
                </button>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-teal-500" />
                    Thâm hụt ước tính
                  </div>
                  <div
                    className={`text-xl sm:text-2xl font-bold mt-1.5 ${
                      summary.deficit_avg >= 150
                        ? "text-emerald-600 dark:text-emerald-400"
                        : summary.deficit_avg >= -150
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {summary.deficit_avg > 0 ? "+" : ""}
                    {formatNumber(summary.deficit_avg)} <span className="text-xs font-normal text-slate-400">kcal</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    TDEE ước tính: ~{formatNumber(summary.est_tdee_avg)}
                  </div>
                </div>
              </div>

              {/* Goal Progress + Morning Weigh-in + Check-in */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Hành trình về {profile.target_weight_kg} kg (2027)
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {profile.start_weight_kg} kg →{" "}
                      <span className="text-emerald-600 dark:text-emerald-400">{profile.current_weight_kg} kg</span> →{" "}
                      {profile.target_weight_kg} kg{" "}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        (đã đạt {progressPct}%)
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Còn lại:{" "}
                    <strong className="text-slate-800 dark:text-slate-100">
                      {Math.max(0, profile.current_weight_kg - profile.target_weight_kg).toFixed(1)} kg
                    </strong>
                  </div>
                </div>
                <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* Morning Weigh-in Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 rounded-xl px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Scale className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Cân sáng ({formatDateVN(data.date)})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {weightDelta !== null ? (
                          <>
                            <span
                              className={
                                weightDelta <= 0
                                  ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                  : "text-amber-600 dark:text-amber-400 font-semibold"
                              }
                            >
                              {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                            </span>{" "}
                            so với lần cân trước ({prevWeightEntry?.weight_kg} kg)
                          </>
                        ) : (
                          "Cập nhật cân nặng & vòng bụng mỗi sáng"
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2.5 py-1.5">
                      <input
                        type="number"
                        step="0.1"
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        placeholder="70.0"
                        className="w-14 text-sm font-bold text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none text-right"
                      />
                      <span className="text-[11px] text-slate-400">kg</span>
                    </div>
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                      <input
                        type="number"
                        step="0.5"
                        value={waistInput}
                        onChange={(e) => setWaistInput(e.target.value)}
                        placeholder="—"
                        className="w-12 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-transparent focus:outline-none text-right"
                      />
                      <span className="text-[11px] text-slate-400">cm</span>
                    </div>
                    <button
                      onClick={handleSaveMorningWeight}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition shadow-sm"
                    >
                      {weightSaved ? <Check className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
                      {weightSaved ? "Đã lưu" : "Lưu cân"}
                    </button>
                  </div>
                </div>

                {/* Health Status (compact 1-row, water/sleep removed for simplicity) */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Cảm nhận hôm nay
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(HEALTH_STATUS_LABELS) as HealthStatus[]).map((st) => {
                      const info = HEALTH_STATUS_LABELS[st];
                      const active = checkin.health_status === st;
                      return (
                        <button
                          key={st}
                          onClick={() => updateCheckin({ health_status: st })}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                            active
                              ? info.color + " ring-2 ring-offset-1 ring-emerald-500/20"
                              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                          }`}
                        >
                          {info.emoji} {info.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Quick Actions Row + AI Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <button
                  onClick={() => {
                    setEditingMeal(null);
                    setMealAutoPhoto(true);
                    setShowMealModal(true);
                  }}
                  className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-2xl p-4 flex items-center gap-3 text-left transition shadow-sm"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Chụp / Up ảnh món AI</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Gemini tự tính calo & macro</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setEditingWorkout(null);
                    setShowWorkoutModal(true);
                  }}
                  className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-2xl p-4 flex items-center gap-3 text-left transition shadow-sm"
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                    <Footprints className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Upload ảnh Google Fit</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Tự đọc bước, km, nhịp tim</div>
                  </div>
                </button>

                <button
                  onClick={() => setSection("analytics")}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-2xl p-4 flex items-center gap-3 text-left transition shadow-sm"
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Xem biểu đồ 7 ngày</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Cân nặng, calo & ổ rò rỉ</div>
                  </div>
                </button>
              </div>

              {/* AI Daily Summary Card (always visible with 1-click button) */}
              <div className="bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-800 dark:to-slate-900 border border-slate-700/50 text-white rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    Nhận xét tổng kết ngày {formatDateVN(data.date)}
                  </div>
                  <button
                    onClick={handleGenerateDailySummary}
                    disabled={generatingSummary}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold disabled:opacity-60 transition shadow-sm"
                  >
                    {generatingSummary ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {generatingSummary
                      ? "Đang chốt sổ..."
                      : checkin.ai_summary
                        ? "Chốt sổ lại bằng AI"
                        : "AI chốt sổ cuối ngày"}
                  </button>
                </div>
                {checkin.ai_summary ? (
                  <p className="text-sm leading-relaxed text-slate-200">{checkin.ai_summary}</p>
                ) : (
                  <p className="text-xs text-slate-400">
                    Bấm <strong>AI chốt sổ cuối ngày</strong> để Gemini tổng hợp bữa ăn, buổi tập, sức khỏe và gợi ý nhịp cho ngày mai.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ================= MEALS SECTION ================= */}
          {section === "meals" && (
            <div className="space-y-4">
              {/* Macro Bar + Action Buttons */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-5">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Tổng calo (TB)</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {formatNumber(summary.in_kcal_avg)}{" "}
                      <span className="text-xs font-normal text-slate-400">
                        ({formatNumber(summary.in_kcal_min)}–{formatNumber(summary.in_kcal_max)})
                      </span>
                    </div>
                  </div>
                  <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />
                  <div className="flex items-center gap-4 text-xs">
                    <div>
                      <span className="text-slate-400">Đạm</span>
                      <div className="font-bold text-emerald-600 dark:text-emerald-400">{summary.protein_g}g</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Tinh bột</span>
                      <div className="font-bold text-amber-600 dark:text-amber-400">{summary.carbs_g}g</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Béo</span>
                      <div className="font-bold text-rose-600 dark:text-rose-400">{summary.fat_g}g</div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingMeal(null);
                      setMealAutoPhoto(true);
                      setShowMealModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/60 shadow-sm"
                  >
                    <Camera className="w-4 h-4" />
                    Ảnh món AI
                  </button>
                  <button
                    onClick={() => {
                      setEditingMeal(null);
                      setMealAutoPhoto(false);
                      setShowMealModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Thêm bữa ăn
                  </button>
                </div>
              </div>

              {/* Quick Presets */}
              {mealPresets.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400 mr-0.5">Thêm nhanh:</span>
                  {mealPresets.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 transition group"
                    >
                      <button
                        onClick={() => handleQuickAddPreset(p)}
                        className="text-xs font-medium pl-3 pr-1.5 py-1 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300"
                      >
                        + {p.name}
                      </button>
                      <button
                        onClick={() => handleDeletePreset(p.id)}
                        className="pr-2 pl-0.5 py-1 text-slate-300 dark:text-slate-600 hover:text-rose-500 transition"
                        title="Xóa món quen"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Meals List */}
              <div className="space-y-3">
                {meals.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-10 text-center text-sm text-slate-400">
                    Chưa có bữa ăn nào cho ngày {formatDateVN(data.date)}. Nhấn <strong>Ảnh món AI</strong> hoặc{" "}
                    <strong>Thêm bữa ăn</strong> để nhập!
                  </div>
                ) : (
                  meals.map((meal) => (
                    <div
                      key={meal.id}
                      className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 ${
                        mealTypeAccent[meal.meal_type] || "border-l-emerald-500"
                      } rounded-2xl p-4 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition shadow-sm`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        {(() => {
                          const mealImgs = parseImageUrls(meal.image_url);
                          if (mealImgs.length === 0) return null;
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setLightbox({ urls: mealImgs, index: 0, alt: meal.description })
                              }
                              className="shrink-0 group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
                              title={`Xem ${mealImgs.length} ảnh`}
                            >
                              <img
                                src={mealImgs[0]}
                                alt={meal.description}
                                className="w-16 h-16 sm:w-20 sm:h-20 object-cover group-hover:scale-105 transition"
                              />
                              {mealImgs.length > 1 && (
                                <span className="absolute bottom-1 right-1 bg-slate-900/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                                  +{mealImgs.length - 1}
                                </span>
                              )}
                            </button>
                          );
                        })()}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full">
                              {MEAL_TYPE_LABELS[meal.meal_type]}
                            </span>
                            {meal.sodium_level === "high" && (
                              <span className="text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2 py-0.5 rounded-full">
                                Natri cao
                              </span>
                            )}
                          </div>
                          <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {meal.description}
                          </p>
                          {meal.ai_notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                              {meal.ai_notes}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                            {meal.tags.map((t) => (
                              <span
                                key={t}
                                className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                              >
                                #{t}
                              </span>
                            ))}
                            <span className="text-[11px] font-medium text-slate-400 ml-1">
                              P {meal.protein_g}g · C {meal.carbs_g}g · F {meal.fat_g}g
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {formatNumber(meal.kcal_min)}–{formatNumber(meal.kcal_max)}
                          </div>
                          <div className="text-[11px] font-medium text-slate-400">kcal</div>
                            <div className="flex items-center justify-end gap-1 mt-2.5">
                              <button
                                onClick={() => {
                                  if (tweakMealId === meal.id) {
                                    setTweakMealId(null);
                                    setTweakText("");
                                  } else {
                                    setTweakMealId(meal.id);
                                    setTweakText("");
                                  }
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60"
                                title="Sửa nhanh bằng AI"
                              >
                                <Wand2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setEditingMeal(meal);
                                  setMealAutoPhoto(false);
                                  setShowMealModal(true);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Sửa"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteMeal(meal.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                                title="Xóa"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                        {/* Inline Natural-Language AI Tweak */}
                        {tweakMealId === meal.id && (
                          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                            <input
                              type="text"
                              value={tweakText}
                              onChange={(e) => setTweakText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleTweakMeal(meal);
                              }}
                              placeholder="VD: bỏ quẩy, bỏ hành phi, Pepsi size bé..."
                              className="flex-1 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/30 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                            />
                            <button
                              onClick={() => handleTweakMeal(meal)}
                              disabled={tweakingMeal || !tweakText.trim()}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                            >
                              {tweakingMeal ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              Cập nhật AI
                            </button>
                          </div>
                        )}
                      </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ================= WORKOUTS SECTION ================= */}
          {section === "workouts" && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-5 text-sm">
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Tiêu hao ước tính</div>
                    <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                      {formatNumber(summary.out_kcal_avg)} <span className="text-xs font-normal text-slate-400">kcal</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Tổng thời gian</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">{summary.total_duration_min} phút</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Số bước</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100">{formatNumber(summary.total_steps)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Điểm nhịp tim</div>
                    <div className="text-base font-bold text-teal-600 dark:text-teal-400">{summary.total_heart_points} pts</div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setEditingWorkout(null);
                    setShowWorkoutModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-indigo-700 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  Upload ảnh Google Fit
                </button>
              </div>

              {workoutPresets.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400 mr-0.5">Emi Wong nhanh:</span>
                  {workoutPresets.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleQuickAddPreset(p)}
                      className="text-xs font-medium px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition"
                    >
                      + {p.name.replace("Emi Wong - ", "EW ")}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                {workouts.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-10 text-center text-sm text-slate-400">
                    Chưa ghi nhận buổi tập nào cho ngày {formatDateVN(data.date)}. Upload ảnh Google Fit hoặc chọn nhanh bài Emi Wong ở trên.
                  </div>
                ) : (
                  workouts.map((w) => (
                    <div
                      key={w.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:shadow-md transition"
                    >
                      <div className="flex items-start justify-between gap-3">
                        {(() => {
                          const wImgs = parseImageUrls(w.image_url);
                          if (wImgs.length === 0) return null;
                          return (
                            <button
                              type="button"
                              onClick={() =>
                                setLightbox({ urls: wImgs, index: 0, alt: w.title })
                              }
                              className="shrink-0 group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                              title={`Xem ${wImgs.length} ảnh Google Fit`}
                            >
                              <img
                                src={wImgs[0]}
                                alt={w.title}
                                className="w-16 h-20 object-cover group-hover:scale-105 transition"
                              />
                              {wImgs.length > 1 && (
                                <span className="absolute bottom-1 right-1 bg-slate-900/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                                  +{wImgs.length - 1}
                                </span>
                              )}
                            </button>
                          );
                        })()}
                        <div className="min-w-0 flex-1">
                          <span
                            className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full uppercase ${
                              w.workout_type === "walk_run"
                                ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                                : "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300"
                            }`}
                          >
                            {w.source === "google_fit_img"
                              ? "Google Fit"
                              : w.workout_type === "emi_wong"
                                ? "Emi Wong"
                                : "Tập luyện"}
                          </span>
                          <div className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 mt-1.5 flex items-center gap-1.5">
                            <span>{w.title}</span>
                            {w.video_url && (
                              <a
                                href={w.video_url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-indigo-500 hover:text-indigo-700 shrink-0"
                                title="Mở YouTube"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span>{w.duration_min} phút</span>
                            {w.distance_km ? <span>{w.distance_km} km</span> : null}
                            {w.steps ? <span>{formatNumber(w.steps)} bước</span> : null}
                            {w.heart_points ? <span>{w.heart_points} điểm nhịp tim</span> : null}
                            {w.pace ? <span>Pace: {w.pace}</span> : null}
                            {w.start_time && w.end_time ? (
                              <span>
                                {w.start_time}–{w.end_time}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                            {w.kcal_min === w.kcal_max
                              ? formatNumber(w.kcal_min)
                              : `${formatNumber(w.kcal_min)}–${formatNumber(w.kcal_max)}`}
                          </div>
                          <div className="text-[11px] text-slate-400">kcal</div>
                          <div className="flex items-center justify-end gap-1 mt-2">
                            <button
                              onClick={() => {
                                setEditingWorkout(w);
                                setShowWorkoutModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Sửa buổi tập"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteWorkout(w.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                              title="Xóa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ================= CALENDAR SECTION ================= */}
          {section === "calendar" && (
            <CheckinCalendar
              history={history}
              selectedDate={data.date}
              onSelectDate={(iso) => {
                refresh(iso);
                setSection("overview");
              }}
            />
          )}

          {/* ================= ANALYTICS SECTION ================= */}
          {section === "analytics" && (
            <AnalyticsCharts history={history} profile={profile} tagStats={tag_stats} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${
                active ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">
                {item.id === "analytics" ? "Biểu đồ" : item.id === "calendar" ? "Lịch" : item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {showMealModal && (
        <MealModal
          logDate={data.date}
          initialMeal={editingMeal}
          autoFocusPhoto={mealAutoPhoto}
          onClose={() => {
            setShowMealModal(false);
            setEditingMeal(null);
            setMealAutoPhoto(false);
          }}
          onSaved={() => refresh(data.date)}
        />
      )}
      {showWorkoutModal && (
        <WorkoutModal
          logDate={data.date}
          initialWorkout={editingWorkout}
          onClose={() => {
            setShowWorkoutModal(false);
            setEditingWorkout(null);
          }}
          onSaved={(targetDate) => refresh(targetDate || data.date)}
        />
      )}
      {showSettings && (
        <SettingsModal
          profile={profile}
          onClose={() => setShowSettings(false)}
          onSaved={() => refresh(data.date)}
        />
      )}

      {/* Lightbox Image Gallery Viewer */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
            title="Đóng"
          >
            <X className="w-6 h-6" />
          </button>
          {lightbox.urls.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev
                      ? { ...prev, index: (prev.index - 1 + prev.urls.length) % prev.urls.length }
                      : null
                  );
                }}
                className="absolute left-4 p-2.5 rounded-full bg-white/10 hover:bg-white/25 text-white"
                title="Ảnh trước"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.urls.length } : null
                  );
                }}
                className="absolute right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/25 text-white"
                title="Ảnh sau"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
              <div className="absolute bottom-5 left-1/2 -translate-x-1/2 bg-black/60 text-white text-xs font-semibold px-3 py-1 rounded-full">
                {lightbox.index + 1} / {lightbox.urls.length}
              </div>
            </>
          )}
          <img
            src={lightbox.urls[lightbox.index]}
            alt={lightbox.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl border border-white/10 object-contain"
          />
        </div>
      )}
    </div>
  );
}
