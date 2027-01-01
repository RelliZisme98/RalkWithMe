"use client";

import { useState, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Footprints,
  CheckCircle2,
  Scale,
  ArrowRight,
  Trophy,
  Award,
  Lock,
  Sparkles,
  Target,
} from "lucide-react";
import { formatDateVN, formatNumber, todayISO } from "@/lib/domain";
import type { DaySummary } from "@/lib/types";

interface CheckinCalendarProps {
  history: DaySummary[];
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
}

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export default function CheckinCalendar({
  history,
  selectedDate,
  onSelectDate,
}: CheckinCalendarProps) {
  const initialParts = selectedDate.split("-").map(Number);
  const [viewYear, setViewYear] = useState(initialParts[0] || 2027);
  const [viewMonth, setViewMonth] = useState((initialParts[1] || 1) - 1); // 0-indexed
  const [previewDate, setPreviewDate] = useState<string>(selectedDate);

  const byDate = useMemo(() => {
    const map = new Map<string, DaySummary>();
    for (const h of history) {
      map.set(h.log_date, h);
    }
    return map;
  }, [history]);

  // Compute current & best streak of consecutive days with meal or workout logged
  const { streak, bestStreak } = useMemo(() => {
    const activeDates = new Set(
      history.filter((h) => h.meal_count > 0 || h.workout_count > 0).map((h) => h.log_date)
    );
    if (activeDates.size === 0) return { streak: 0, bestStreak: 0 };
    const sorted = [...activeDates].sort();

    // Best streak across entire history
    let best = 1;
    let run = 1;
    for (let i = 1; i < sorted.length; i++) {
      const prev = new Date(`${sorted[i - 1]}T00:00:00Z`).getTime();
      const curr = new Date(`${sorted[i]}T00:00:00Z`).getTime();
      if (curr - prev === 86400000) {
        run += 1;
        if (run > best) best = run;
      } else {
        run = 1;
      }
    }

    // Current streak from latest active date backwards
    let count = 0;
    let cursor = new Date(`${sorted[sorted.length - 1]}T00:00:00Z`);
    while (true) {
      const iso = cursor.toISOString().slice(0, 10);
      if (activeDates.has(iso)) {
        count += 1;
        cursor = new Date(cursor.getTime() - 86400000);
      } else {
        break;
      }
    }
    return { streak: count, bestStreak: Math.max(best, count) };
  }, [history]);

  // Compute badges / milestones
  const badges = useMemo(() => {
    const maxSteps = history.reduce((m, h) => Math.max(m, h.total_steps), 0);
    const heartPoints7d = history.slice(-7).reduce((s, h) => s + h.total_heart_points, 0);
    const weights = history.map((h) => h.weight_kg).filter((w): w is number => w !== null);
    const minWeight = weights.length > 0 ? Math.min(...weights) : null;

    const list = [
      {
        id: "streak3",
        title: "Khởi động 3 ngày",
        desc: "Check-in 3 ngày liên tiếp",
        unlocked: bestStreak >= 3,
        progress: `${Math.min(3, bestStreak)}/3 ngày`,
        pct: Math.min(100, Math.round((bestStreak / 3) * 100)),
        color: "from-emerald-500 to-teal-500",
        icon: Flame,
      },
      {
        id: "streak7",
        title: "Giữ nhịp 7 ngày",
        desc: "Chuỗi 1 tuần không đứt gãy",
        unlocked: bestStreak >= 7,
        progress: `${Math.min(7, bestStreak)}/7 ngày`,
        pct: Math.min(100, Math.round((bestStreak / 7) * 100)),
        color: "from-amber-400 to-orange-500",
        icon: Flame,
      },
      {
        id: "streak14",
        title: "Bền bỉ 14 ngày",
        desc: "2 tuần check-in liên tiếp",
        unlocked: bestStreak >= 14,
        progress: `${Math.min(14, bestStreak)}/14 ngày`,
        pct: Math.min(100, Math.round((bestStreak / 14) * 100)),
        color: "from-sky-500 to-indigo-500",
        icon: Award,
      },
      {
        id: "streak30",
        title: "Thói quen thép 30 ngày",
        desc: "1 tháng giữ kỷ luật hoàn hảo",
        unlocked: bestStreak >= 30,
        progress: `${Math.min(30, bestStreak)}/30 ngày`,
        pct: Math.min(100, Math.round((bestStreak / 30) * 100)),
        color: "from-violet-500 to-purple-600",
        icon: Trophy,
      },
      {
        id: "who150",
        title: "Vượt chuẩn WHO",
        desc: "≥ 150 điểm nhịp tim / 7 ngày",
        unlocked: heartPoints7d >= 150,
        progress: `${Math.min(150, heartPoints7d)}/150 pts`,
        pct: Math.min(100, Math.round((heartPoints7d / 150) * 100)),
        color: "from-indigo-500 to-blue-600",
        icon: Sparkles,
      },
      {
        id: "steps10k",
        title: "Mốc 10.000 bước",
        desc: "Chạm ≥ 10k bước trong 1 ngày",
        unlocked: maxSteps >= 10000,
        progress: `${formatNumber(Math.min(10000, maxSteps))}/10.000`,
        pct: Math.min(100, Math.round((maxSteps / 10000) * 100)),
        color: "from-sky-400 to-cyan-500",
        icon: Footprints,
      },
      {
        id: "w69",
        title: "Cột mốc 69 kg",
        desc: "Xuống ≤ 69,0 kg lần đầu",
        unlocked: minWeight !== null && minWeight <= 69,
        progress: minWeight !== null ? (minWeight <= 69 ? "Đã đạt" : `Hiện min ${minWeight} kg`) : "Chưa cân",
        pct: minWeight !== null ? (minWeight <= 69 ? 100 : Math.max(0, Math.round(((76 - minWeight) / 7) * 100))) : 0,
        color: "from-emerald-500 to-green-600",
        icon: Scale,
      },
      {
        id: "w67",
        title: "Cột mốc 67 kg",
        desc: "Xuống ≤ 67,0 kg",
        unlocked: minWeight !== null && minWeight <= 67,
        progress: minWeight !== null ? (minWeight <= 67 ? "Đã đạt" : `Còn ${(minWeight - 67).toFixed(1)} kg`) : "Chưa cân",
        pct: minWeight !== null ? (minWeight <= 67 ? 100 : Math.max(0, Math.round(((76 - minWeight) / 9) * 100))) : 0,
        color: "from-teal-500 to-emerald-600",
        icon: Target,
      },
      {
        id: "w65",
        title: "Về đích 65 kg",
        desc: "Chinh phục mục tiêu năm 2027!",
        unlocked: minWeight !== null && minWeight <= 65,
        progress: minWeight !== null ? (minWeight <= 65 ? "Đã đạt 🎉" : `Còn ${(minWeight - 65).toFixed(1)} kg`) : "Chưa cân",
        pct: minWeight !== null ? (minWeight <= 65 ? 100 : Math.max(0, Math.round(((76 - minWeight) / 11) * 100))) : 0,
        color: "from-amber-400 to-rose-500",
        icon: Trophy,
      },
    ];
    return list;
  }, [history, bestStreak]);

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const monthCells = useMemo(() => {
    const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1));
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    // Monday = 0 ... Sunday = 6
    const startWeekday = (firstDay.getUTCDay() + 6) % 7;
    const cells: ({ iso: string; day: number } | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ iso: `${viewYear}-${mm}-${dd}`, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
    const days = history.filter(
      (h) => h.log_date.startsWith(prefix) && (h.meal_count > 0 || h.workout_count > 0)
    );
    const deficitDays = days.filter((h) => h.deficit_avg >= 200).length;
    const workoutDays = days.filter((h) => h.workout_count > 0).length;
    const totalSteps = days.reduce((s, h) => s + h.total_steps, 0);
    return { checkedDays: days.length, deficitDays, workoutDays, totalSteps };
  }, [history, viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const previewSummary = byDate.get(previewDate) || null;
  const today = todayISO();

  return (
    <div className="space-y-5">
      {/* Motivation Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 text-white rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-emerald-100 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-300" /> Chuỗi check-in (Streak)
          </div>
          <div className="text-3xl font-bold mt-1.5">
            {streak} <span className="text-sm font-medium text-emerald-100">ngày liên tiếp</span>
          </div>
          <div className="text-[11px] text-emerald-100/90 mt-1">
            Đừng phá vỡ chuỗi — giữ nhịp mỗi ngày!
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Check-in tháng {viewMonth + 1}
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
            {monthStats.checkedDays} <span className="text-xs font-normal text-slate-400">ngày</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {monthStats.deficitDays} ngày thâm hụt đẹp (≥ 200 kcal)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-indigo-500" /> Ngày có tập luyện
          </div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1.5">
            {monthStats.workoutDays} <span className="text-xs font-normal text-slate-400">ngày</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Tháng {viewMonth + 1}/{viewYear}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Footprints className="w-3.5 h-3.5 text-teal-500" /> Tổng bước tháng {viewMonth + 1}
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1.5">
            {formatNumber(monthStats.totalSteps)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Tích lũy bền bỉ mỗi ngày
          </div>
        </div>
      </div>

      {/* Calendar Grid + Selected Day Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
              Tháng {viewMonth + 1} / {viewYear}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                onClick={prevMonth}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Tháng trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const [y, m] = today.split("-").map(Number);
                  setViewYear(y);
                  setViewMonth(m - 1);
                  setPreviewDate(today);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Hôm nay
              </button>
              <button
                onClick={nextMonth}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Tháng sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-2 mb-2">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-2">
            {monthCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} className="h-16 sm:h-20" />;
              const s = byDate.get(cell.iso);
              const hasData = Boolean(s && (s.meal_count > 0 || s.workout_count > 0));
              const isSelected = previewDate === cell.iso;
              const isToday = cell.iso === today;

              let cellBg =
                "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500";
              if (hasData && s) {
                if (s.deficit_avg >= 200) {
                  cellBg =
                    "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200";
                } else if (s.deficit_avg >= -150) {
                  cellBg =
                    "bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200";
                } else {
                  cellBg =
                    "bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200";
                }
              }

              return (
                <button
                  key={cell.iso}
                  onClick={() => setPreviewDate(cell.iso)}
                  className={`h-16 sm:h-20 rounded-xl border p-1.5 flex flex-col justify-between text-left transition hover:scale-[1.02] ${cellBg} ${
                    isSelected ? "ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900" : ""
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-bold ${
                        isToday
                          ? "bg-emerald-600 text-white px-1.5 py-0.5 rounded-md leading-none"
                          : ""
                      }`}
                    >
                      {cell.day}
                    </span>
                    {s?.workout_count ? (
                      <Flame className="w-3 h-3 text-orange-500 shrink-0" />
                    ) : null}
                  </div>
                  {hasData && s ? (
                    <div className="w-full space-y-0.5">
                      <div className="text-[10px] sm:text-[11px] font-bold leading-none truncate tabular-nums">
                        {s.deficit_avg > 0 ? `+${formatNumber(s.deficit_avg)}` : formatNumber(s.deficit_avg)}
                      </div>
                      {s.weight_kg && (
                        <div className="hidden sm:block text-[9px] opacity-75 leading-none">
                          {s.weight_kg} kg
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[9px] opacity-40 leading-none">—</div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-200 dark:bg-emerald-800 inline-block" /> Thâm hụt đẹp (≥ +200 kcal)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-sky-200 dark:bg-sky-800 inline-block" /> Quanh hòa vốn (-150 → +199)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-200 dark:bg-amber-800 inline-block" /> Dư nhẹ (&lt; -150)
            </span>
            <span className="flex items-center gap-1.5">
              <Flame className="w-3 h-3 text-orange-500" /> Có tập luyện
            </span>
          </div>
        </div>

        {/* Preview Panel for Clicked Date */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Chi tiết ngày đã chọn</div>
              <div className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatDateVN(previewDate)}
              </div>
            </div>

            {previewSummary && (previewSummary.meal_count > 0 || previewSummary.workout_count > 0) ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Đã nạp (TB)</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {formatNumber(previewSummary.in_kcal_avg)} kcal
                    </div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Thâm hụt</div>
                    <div
                      className={`text-base font-bold mt-0.5 ${
                        previewSummary.deficit_avg >= 150
                          ? "text-emerald-600 dark:text-emerald-400"
                          : previewSummary.deficit_avg >= -150
                            ? "text-sky-600 dark:text-sky-400"
                            : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {previewSummary.deficit_avg > 0 ? "+" : ""}
                      {formatNumber(previewSummary.deficit_avg)} kcal
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/40 rounded-xl p-3">
                  <div className="flex justify-between">
                    <span>Số bữa ăn:</span>
                    <strong className="text-slate-900 dark:text-slate-100">{previewSummary.meal_count} bữa</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Tập luyện:</span>
                    <strong className="text-slate-900 dark:text-slate-100">
                      {previewSummary.total_duration_min} phút ({formatNumber(previewSummary.out_kcal_avg)} kcal)
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Bước chân:</span>
                    <strong className="text-slate-900 dark:text-slate-100">
                      {formatNumber(previewSummary.total_steps)} bước
                    </strong>
                  </div>
                  {previewSummary.weight_kg && (
                    <div className="flex justify-between">
                      <span className="flex items-center gap-1">
                        <Scale className="w-3 h-3" /> Cân nặng:
                      </span>
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {previewSummary.weight_kg} kg
                      </strong>
                    </div>
                  )}
                </div>

                {previewSummary.ai_summary && (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 border-l-2 border-emerald-500 pl-3">
                    {previewSummary.ai_summary}
                  </p>
                )}
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-400">
                Chưa có dữ liệu check-in cho ngày này.
              </div>
            )}
          </div>

          <button
            onClick={() => onSelectDate(previewDate)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition shadow-sm"
          >
            Mở nhật ký ngày {formatDateVN(previewDate)}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Badges / Milestones Showcase */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              Huy hiệu & Cột mốc
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kỷ lục streak cao nhất: <strong>{bestStreak} ngày</strong>
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            Đã mở khóa {unlockedCount}/{badges.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {badges.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.id}
                className={`rounded-2xl border p-3.5 transition ${
                  b.unlocked
                    ? "bg-white dark:bg-slate-800/70 border-emerald-200 dark:border-emerald-800/70 shadow-sm"
                    : "bg-slate-50/70 dark:bg-slate-800/30 border-slate-200/80 dark:border-slate-800 opacity-80"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      b.unlocked
                        ? `bg-gradient-to-br ${b.color} text-white shadow-sm`
                        : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {b.unlocked ? <Icon className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {b.title}
                      </div>
                      {b.unlocked && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {b.desc}
                    </div>
                    <div className="mt-2 space-y-1">
                      <div className="flex justify-between text-[10px] font-semibold">
                        <span className={b.unlocked ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}>
                          {b.progress}
                        </span>
                        <span className="text-slate-400">{b.pct}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-200/70 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            b.unlocked ? `bg-gradient-to-r ${b.color}` : "bg-slate-400 dark:bg-slate-500"
                          }`}
                          style={{ width: `${b.pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
