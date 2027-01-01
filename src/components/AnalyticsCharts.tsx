"use client";

import { useState, useMemo, useEffect } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  AreaChart,
  Area,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { Flame, Footprints, HeartPulse, TrendingDown, Target, Trophy, Award, CalendarCheck } from "lucide-react";
import { formatNumber, formatShortDate } from "@/lib/domain";
import type { DaySummary, UserProfile } from "@/lib/types";

interface AnalyticsChartsProps {
  history: DaySummary[];
  profile: UserProfile;
  tagStats: { tag: string; count: number; total_kcal: number }[];
}

type RangeKey = 7 | 14 | 30 | "custom";
type ChartSubTab = "energy" | "activity" | "body" | "records";

export default function AnalyticsCharts({ history, profile, tagStats }: AnalyticsChartsProps) {
  const [range, setRange] = useState<RangeKey>(14);
  const [subTab, setSubTab] = useState<ChartSubTab>("energy");
  const [isDark, setIsDark] = useState(false);

  const activeHistory = useMemo(
    () => history.filter((d) => d.meal_count > 0 || d.workout_count > 0 || d.weight_kg !== null),
    [history]
  );

  const minDate = activeHistory[0]?.log_date || "";
  const maxDate = activeHistory[activeHistory.length - 1]?.log_date || "";

  const [fromDate, setFromDate] = useState<string>(minDate);
  const [toDate, setToDate] = useState<string>(maxDate);

  useEffect(() => {
    if (range !== "custom" && activeHistory.length > 0) {
      const sub = activeHistory.slice(-range);
      setFromDate(sub[0].log_date);
      setToDate(sub[sub.length - 1].log_date);
    }
  }, [range, activeHistory]);

  useEffect(() => {
    const update = () => setIsDark(document.documentElement.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const tickColor = isDark ? "#cbd5e1" : "#475569";
  const rightTickColor = isDark ? "#a5b4fc" : "#4f46e5";
  const tooltipProps = {
    cursor: { fill: "rgba(148, 163, 184, 0.1)" },
    contentStyle: {
      borderRadius: "12px",
      border: "1px solid #334155",
      backgroundColor: "#0f172a",
      color: "#f8fafc",
      fontSize: "12px",
      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.4)",
    },
    labelStyle: {
      color: "#94a3b8",
      fontWeight: 600,
      marginBottom: "4px",
    },
    itemStyle: {
      color: "#f8fafc",
      fontWeight: 600,
      padding: "1px 0",
    },
  };

  const sliced = useMemo(() => {
    if (range === "custom") {
      return activeHistory.filter((d) => {
        if (fromDate && d.log_date < fromDate) return false;
        if (toDate && d.log_date > toDate) return false;
        return true;
      });
    }
    return activeHistory.slice(-range);
  }, [activeHistory, range, fromDate, toDate]);

  const chartData = useMemo(
    () =>
      sliced.map((d) => ({
        date: formatShortDate(d.log_date),
        fullDate: d.log_date,
        inAvg: d.in_kcal_avg,
        tdeeAvg: d.est_tdee_avg,
        deficitAvg: d.deficit_avg,
        steps: d.total_steps,
        heartPoints: d.total_heart_points,
        duration: d.total_duration_min,
        outKcal: d.out_kcal_avg,
        weight: d.weight_kg,
        waist: d.waist_cm,
        protein: d.protein_g,
        carbs: d.carbs_g,
        fat: d.fat_g,
      })),
    [sliced]
  );

  const weightData = useMemo(
    () =>
      sliced
        .filter((d) => d.weight_kg !== null)
        .map((d) => ({ date: formatShortDate(d.log_date), weight: d.weight_kg, waist: d.waist_cm })),
    [sliced]
  );

  const daysWithMeals = useMemo(() => sliced.filter((d) => d.meal_count > 0), [sliced]);

  const avgDeficit = daysWithMeals.length
    ? Math.round(daysWithMeals.reduce((s, d) => s + d.deficit_avg, 0) / daysWithMeals.length)
    : 0;
  const avgIn = daysWithMeals.length
    ? Math.round(daysWithMeals.reduce((s, d) => s + d.in_kcal_avg, 0) / daysWithMeals.length)
    : 0;
  const avgSteps = sliced.length
    ? Math.round(sliced.reduce((s, d) => s + d.total_steps, 0) / sliced.length)
    : 0;
  const heartPoints7d = history.slice(-7).reduce((s, d) => s + d.total_heart_points, 0);

  // Macro totals (average grams/day)
  const avgProtein = daysWithMeals.length
    ? Math.round(daysWithMeals.reduce((s, d) => s + d.protein_g, 0) / daysWithMeals.length)
    : 0;
  const avgCarbs = daysWithMeals.length
    ? Math.round(daysWithMeals.reduce((s, d) => s + d.carbs_g, 0) / daysWithMeals.length)
    : 0;
  const avgFat = daysWithMeals.length
    ? Math.round(daysWithMeals.reduce((s, d) => s + d.fat_g, 0) / daysWithMeals.length)
    : 0;

  const macroPieData = [
    { name: "Đạm (P)", value: avgProtein * 4, grams: avgProtein, color: "#10b981" },
    { name: "Tinh bột (C)", value: avgCarbs * 4, grams: avgCarbs, color: "#f59e0b" },
    { name: "Béo (F)", value: avgFat * 9, grams: avgFat, color: "#f43f5e" },
  ].filter((m) => m.value > 0);

  // Projected days to reach target weight (1 kg fat ≈ 7700 kcal)
  const remainingKg = Math.max(0, profile.current_weight_kg - profile.target_weight_kg);
  const projectedWeeks =
    avgDeficit > 50 ? Math.ceil((remainingKg * 7700) / (avgDeficit * 7)) : null;

  // Personal Records & Consistency Stats for selected range
  const records = useMemo(() => {
    const maxStepsDay = sliced.reduce<DaySummary | null>(
      (best, d) => (d.total_steps > (best?.total_steps || 0) ? d : best),
      null
    );
    const maxDistDay = sliced.reduce<DaySummary | null>(
      (best, d) => (d.total_distance_km > (best?.total_distance_km || 0) ? d : best),
      null
    );
    const maxDeficitDay = daysWithMeals.reduce<DaySummary | null>(
      (best, d) => (d.deficit_avg > (best?.deficit_avg ?? -Infinity) ? d : best),
      null
    );
    const minIntakeDay = daysWithMeals.reduce<DaySummary | null>(
      (best, d) => (d.in_kcal_avg < (best?.in_kcal_avg ?? Infinity) ? d : best),
      null
    );
    const withWeight = sliced.filter((d) => d.weight_kg !== null);
    const minWeightDay = withWeight.reduce<DaySummary | null>(
      (best, d) => ((d.weight_kg ?? Infinity) < (best?.weight_kg ?? Infinity) ? d : best),
      null
    );

    const totalDays = Math.max(1, sliced.length);
    const pctDeficit = Math.round((daysWithMeals.filter((d) => d.deficit_avg >= 200).length / totalDays) * 100);
    const pctWorkout = Math.round((sliced.filter((d) => d.workout_count > 0).length / totalDays) * 100);
    const pct10k = Math.round((sliced.filter((d) => d.total_steps >= 10000).length / totalDays) * 100);
    const totalOutKcal = sliced.reduce((s, d) => s + d.out_kcal_avg, 0);
    const totalSteps = sliced.reduce((s, d) => s + d.total_steps, 0);
    const totalDist = Number(sliced.reduce((s, d) => s + d.total_distance_km, 0).toFixed(2));

    return {
      maxStepsDay,
      maxDistDay,
      maxDeficitDay,
      minIntakeDay,
      minWeightDay,
      pctDeficit,
      pctWorkout,
      pct10k,
      totalOutKcal,
      totalSteps,
      totalDist,
    };
  }, [sliced, daysWithMeals]);

  return (
    <div className="space-y-5">
      {/* Controls Bar: Sub-tabs + Range */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-2xl">
          {[
            { id: "energy" as ChartSubTab, label: "Năng lượng & Thâm hụt" },
            { id: "activity" as ChartSubTab, label: "Vận động & Nhịp tim" },
            { id: "body" as ChartSubTab, label: "Cân nặng & Macro" },
            { id: "records" as ChartSubTab, label: "Thống kê & Kỷ lục" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                subTab === t.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1 rounded-xl text-xs">
            <span className="text-slate-400">Từ</span>
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => {
                setFromDate(e.target.value);
                setRange("custom");
              }}
              className="bg-transparent text-slate-800 dark:text-slate-100 font-medium focus:outline-none cursor-pointer"
            />
            <span className="text-slate-400">→</span>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => {
                setToDate(e.target.value);
                setRange("custom");
              }}
              className="bg-transparent text-slate-800 dark:text-slate-100 font-medium focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1 rounded-xl">
            {([7, 14, 30] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  range === r
                    ? "bg-emerald-600 text-white"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {r} ngày
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-500" /> Thâm hụt TB ({range === "custom" ? `${sliced.length} ngày` : `${range} ngày`})
          </div>
          <div
            className={`text-2xl font-bold mt-1.5 ${
              avgDeficit >= 200
                ? "text-emerald-600 dark:text-emerald-400"
                : avgDeficit >= 0
                  ? "text-sky-600 dark:text-sky-400"
                  : "text-amber-600 dark:text-amber-400"
            }`}
          >
            {avgDeficit > 0 ? "+" : ""}
            {formatNumber(avgDeficit)} <span className="text-xs font-normal text-slate-400">kcal</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Nạp TB: {formatNumber(avgIn)} kcal/ngày
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-teal-500" /> Dự phóng về {profile.target_weight_kg} kg
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
            {projectedWeeks ? `~${projectedWeeks} tuần` : "Cần thêm dữ liệu"}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Còn {remainingKg.toFixed(1)} kg · ~{((avgDeficit * 7) / 7700).toFixed(2)} kg/tuần
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Footprints className="w-3.5 h-3.5 text-indigo-500" /> Bước chân TB ({range === "custom" ? `${sliced.length} ngày` : `${range} ngày`})
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
            {formatNumber(avgSteps)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Mục tiêu đều: 8.000–10.000 bước</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <HeartPulse className="w-3.5 h-3.5 text-rose-500" /> Điểm nhịp tim (7 ngày)
          </div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1.5">
            {formatNumber(heartPoints7d)} <span className="text-xs font-normal text-slate-400">/ 150</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {heartPoints7d >= 150 ? "Vượt chuẩn WHO 🎉" : "Cố lên thêm chút nữa"}
          </div>
        </div>
      </div>

      {/* ================= SUB-TAB 1: ENERGY & DEFICIT ================= */}
      {subTab === "energy" && (
        <div className="space-y-5">
          {/* Intake vs TDEE */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  Calo nạp vào vs TDEE ước tính
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Đường nét đứt cam là BMR ({formatNumber(profile.bmr_kcal)} kcal) — không nên ăn dưới mốc này
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Calo nạp (TB)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-indigo-500 inline-block" /> TDEE ước tính
                </span>
                <span className="flex items-center gap-1.5 text-amber-500">
                  <span className="w-3 border-t-2 border-dashed border-amber-500 inline-block" /> BMR ({formatNumber(profile.bmr_kcal)})
                </span>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: tickColor }} />
                  <YAxis tick={{ fontSize: 12, fill: tickColor }} domain={[0, "dataMax + 300"]} />
                  <Tooltip
                    {...tooltipProps}
                    formatter={(value: number, name: string) => [
                      `${formatNumber(value)} kcal`,
                      name === "inAvg" ? "Calo nạp (TB)" : "TDEE ước tính",
                    ]}
                  />
                  <ReferenceLine
                    y={profile.bmr_kcal}
                    stroke="#f59e0b"
                    strokeDasharray="5 5"
                  />
                  <Bar dataKey="inAvg" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={38} />
                  <Line
                    type="monotone"
                    dataKey="tdeeAvg"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: "#6366f1" }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Daily Deficit / Surplus Diverging Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-1">
              Thâm hụt / Dư năng lượng từng ngày
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Cột xanh dương/xanh lá: thâm hụt (giảm mỡ) · Cột vàng/đỏ: dư năng lượng
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: tickColor }} />
                  <YAxis tick={{ fontSize: 12, fill: tickColor }} />
                  <ReferenceLine y={0} stroke="#64748b" />
                  <Tooltip
                    {...tooltipProps}
                    formatter={(val: number) => [
                      `${val > 0 ? "+" : ""}${formatNumber(val)} kcal`,
                      val >= 0 ? "Thâm hụt" : "Dư nhẹ",
                    ]}
                  />
                  <Bar dataKey="deficitAvg" radius={[6, 6, 0, 0]} maxBarSize={38}>
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          entry.deficitAvg >= 200
                            ? "#10b981"
                            : entry.deficitAvg >= 0
                              ? "#0ea5e9"
                              : "#f59e0b"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: ACTIVITY & STEPS ================= */}
      {subTab === "activity" && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  Số bước chân & Điểm nhịp tim từng ngày
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mốc tham chiếu: 10.000 bước/ngày (đường nét đứt)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-sky-500 inline-block" /> Số bước
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-indigo-500 inline-block" /> Điểm nhịp tim
                </span>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="stepsBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" stopOpacity={1} />
                      <stop offset="100%" stopColor="#0284c7" stopOpacity={0.85} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.18} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: tickColor }} />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 12, fill: tickColor }}
                    tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : String(v))}
                  />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: rightTickColor }} />
                  <Tooltip
                    {...tooltipProps}
                    formatter={(val: number, name: string) => [
                      name === "steps" ? `${formatNumber(val)} bước` : `${val} pts`,
                      name === "steps" ? "Số bước" : "Điểm nhịp tim",
                    ]}
                  />
                  <ReferenceLine
                    yAxisId="left"
                    y={10000}
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    label={{ value: "10k", position: "insideTopRight", fontSize: 10, fill: "#10b981" }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="steps"
                    fill="url(#stepsBarGrad)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="heartPoints"
                    stroke="#818cf8"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "#818cf8", strokeWidth: 2, stroke: "#0f172a" }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-500" /> Calo tiêu hao từ tập luyện
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Bao gồm chạy nhẹ/đi bộ ngoài trời (Google Fit) và các bài Emi Wong
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: tickColor }} />
                  <YAxis tick={{ fontSize: 12, fill: tickColor }} />
                  <Tooltip
                    {...tooltipProps}
                    formatter={(val: number) => [`${formatNumber(val)} kcal`, "Tiêu hao"]}
                  />
                  <Bar dataKey="outKcal" fill="#f97316" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: WEIGHT, MACRO & TAGS ================= */}
      {subTab === "body" && (
        <div className="space-y-5">
          {/* Weight Trend */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-1">Xu hướng cân nặng</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Xuất phát {profile.start_weight_kg} kg → Hiện tại {profile.current_weight_kg} kg → Mục tiêu {profile.target_weight_kg} kg
            </p>
            {weightData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weightData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="weightGrad2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: tickColor }} />
                    <YAxis
                      domain={[
                        Math.floor(Math.min(...weightData.map((w) => w.weight || 70)) - 0.8),
                        Math.ceil(Math.max(...weightData.map((w) => w.weight || 70)) + 0.8),
                      ]}
                      tick={{ fontSize: 12, fill: tickColor }}
                    />
                    <Tooltip
                      {...tooltipProps}
                      formatter={(val: number) => [`${val} kg`, "Cân nặng"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="weight"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#weightGrad2)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-52 flex items-center justify-center text-sm text-slate-400">
                Chưa có dữ liệu cân nặng. Hãy ghi ở ô Cân sáng mỗi ngày!
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Macro Pie */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-1">
                Phân bổ Macro TB / ngày
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Tỷ trọng năng lượng từ Đạm · Tinh bột · Béo
              </p>
              {macroPieData.length > 0 ? (
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="h-48 w-48 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={macroPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={3}
                        >
                          {macroPieData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          {...tooltipProps}
                          formatter={(val: number) => [`${formatNumber(val)} kcal`, ""]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2.5 flex-1 w-full">
                    {macroPieData.map((m) => {
                      const total = macroPieData.reduce((s, x) => s + x.value, 0) || 1;
                      const pct = Math.round((m.value / total) * 100);
                      return (
                        <div key={m.name} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-medium">
                            <span
                              className="w-3 h-3 rounded-full inline-block"
                              style={{ backgroundColor: m.color }}
                            />
                            {m.name}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {m.grams}g <span className="text-slate-400 font-normal">({pct}%)</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="h-48 flex items-center justify-center text-sm text-slate-400">
                  Chưa có dữ liệu macro.
                </div>
              )}
            </div>

            {/* Calorie Leak Tags */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-1">
                &ldquo;Ổ rò rỉ&rdquo; calo theo nhóm món
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Tổng hợp từ các tag của bữa ăn đã ghi nhận
              </p>
              {tagStats.length > 0 ? (
                <div className="space-y-3">
                  {tagStats.slice(0, 6).map((t) => {
                    const maxVal = tagStats[0]?.total_kcal || 1;
                    const pct = Math.min(100, Math.round((t.total_kcal / maxVal) * 100));
                    return (
                      <div key={t.tag}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700 dark:text-slate-300 capitalize">
                            #{t.tag} <span className="text-slate-400 font-normal">({t.count} lần)</span>
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatNumber(t.total_kcal)} kcal
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="h-48 flex items-center justify-center text-sm text-slate-400">
                  Chưa có dữ liệu tag món ăn.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ================= SUB-TAB 4: STATS & RECORDS ================= */}
      {subTab === "records" && (
        <div className="space-y-5">
          {/* Personal Records */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              {
                label: "Nhiều bước nhất",
                value: records.maxStepsDay ? `${formatNumber(records.maxStepsDay.total_steps)}` : "—",
                sub: records.maxStepsDay ? formatShortDate(records.maxStepsDay.log_date) : "",
                color: "text-sky-600 dark:text-sky-400",
                icon: Footprints,
              },
              {
                label: "Xa nhất (km)",
                value: records.maxDistDay ? `${records.maxDistDay.total_distance_km} km` : "—",
                sub: records.maxDistDay ? formatShortDate(records.maxDistDay.log_date) : "",
                color: "text-indigo-600 dark:text-indigo-400",
                icon: Award,
              },
              {
                label: "Thâm hụt cao nhất",
                value: records.maxDeficitDay
                  ? `+${formatNumber(records.maxDeficitDay.deficit_avg)}`
                  : "—",
                sub: records.maxDeficitDay ? `${formatShortDate(records.maxDeficitDay.log_date)} (kcal)` : "",
                color: "text-emerald-600 dark:text-emerald-400",
                icon: Trophy,
              },
              {
                label: "Nạp gọn nhất",
                value: records.minIntakeDay
                  ? `${formatNumber(records.minIntakeDay.in_kcal_avg)}`
                  : "—",
                sub: records.minIntakeDay ? `${formatShortDate(records.minIntakeDay.log_date)} (kcal)` : "",
                color: "text-teal-600 dark:text-teal-400",
                icon: TrendingDown,
              },
              {
                label: "Cân nhẹ nhất",
                value: records.minWeightDay?.weight_kg ? `${records.minWeightDay.weight_kg} kg` : "—",
                sub: records.minWeightDay ? formatShortDate(records.minWeightDay.log_date) : "",
                color: "text-amber-600 dark:text-amber-400",
                icon: Target,
              },
            ].map((r) => {
              const Icon = r.icon;
              return (
                <div
                  key={r.label}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm"
                >
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Icon className={`w-3.5 h-3.5 ${r.color}`} />
                    {r.label}
                  </div>
                  <div className={`text-xl font-bold mt-1.5 ${r.color}`}>{r.value}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{r.sub}</div>
                </div>
              );
            })}
          </div>

          {/* Consistency & Cumulative Totals */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3.5">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <CalendarCheck className="w-4 h-4 text-emerald-500" /> Tỷ lệ giữ nhịp ({sliced.length} ngày)
              </h3>
              {[
                { label: "Ngày thâm hụt đẹp (≥ +200 kcal)", pct: records.pctDeficit, color: "bg-emerald-500" },
                { label: "Ngày có tập luyện", pct: records.pctWorkout, color: "bg-indigo-500" },
                { label: "Ngày chạm mốc ≥ 10.000 bước", pct: records.pct10k, color: "bg-sky-500" },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-600 dark:text-slate-300 font-medium">{row.label}</span>
                    <span className="font-bold text-slate-900 dark:text-slate-100">{row.pct}%</span>
                  </div>
                  <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className={`h-full ${row.color} rounded-full transition-all`} style={{ width: `${row.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                Tổng tích lũy trong khoảng đã chọn
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Tổng bước</div>
                  <div className="text-lg font-bold text-sky-600 dark:text-sky-400 mt-0.5">
                    {formatNumber(records.totalSteps)}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Tổng quãng</div>
                  <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {records.totalDist} km
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Đốt từ tập</div>
                  <div className="text-lg font-bold text-orange-500 mt-0.5">
                    {formatNumber(records.totalOutKcal)}
                  </div>
                </div>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Tương đương <strong className="text-emerald-600 dark:text-emerald-400">~{(records.totalOutKcal / 7700).toFixed(2)} kg mỡ</strong> đốt riêng từ các buổi tập luyện!
              </div>
            </div>
          </div>

          {/* Daily Summary Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-3">
              Bảng chi tiết từng ngày
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Ngày</th>
                    <th className="py-2 px-2 font-semibold text-right">Nạp (TB)</th>
                    <th className="py-2 px-2 font-semibold text-right">Tập (kcal)</th>
                    <th className="py-2 px-2 font-semibold text-right">Bước</th>
                    <th className="py-2 px-2 font-semibold text-right">Thâm hụt</th>
                    <th className="py-2 pl-2 font-semibold text-right">Cân nặng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {[...sliced].reverse().map((d) => (
                    <tr key={d.log_date} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-semibold text-slate-800 dark:text-slate-200">
                        {formatShortDate(d.log_date)}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {formatNumber(d.in_kcal_avg)}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-orange-500 font-medium">
                        {formatNumber(d.out_kcal_avg)}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-sky-600 dark:text-sky-400">
                        {formatNumber(d.total_steps)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right tabular-nums font-bold ${
                          d.deficit_avg >= 200
                            ? "text-emerald-600 dark:text-emerald-400"
                            : d.deficit_avg >= 0
                              ? "text-sky-600 dark:text-sky-400"
                              : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {d.deficit_avg > 0 ? "+" : ""}
                        {formatNumber(d.deficit_avg)}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {d.weight_kg ? `${d.weight_kg} kg` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
