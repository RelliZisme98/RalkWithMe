"use client";

import { useState } from "react";
import { X, Save, Loader2, Calculator } from "lucide-react";
import type { UserProfile } from "@/lib/types";

interface SettingsModalProps {
  profile: UserProfile;
  onClose: () => void;
  onSaved: () => void;
}

export default function SettingsModal({ profile, onClose, onSaved }: SettingsModalProps) {
  const [form, setForm] = useState({ ...profile });
  const [saving, setSaving] = useState(false);

  // Mifflin-St Jeor calculator inputs (no DB migration required)
  const [showCalc, setShowCalc] = useState(false);
  const [gender, setGender] = useState<"male" | "female">("male");
  const [age, setAge] = useState(25);
  const [activityFactor, setActivityFactor] = useState(1.25);

  const recalcAndApply = (
    w: number,
    h: number,
    a: number,
    g: "male" | "female",
    factor: number
  ) => {
    if (!w || !h || !a) return;
    const bmrRaw = 10 * w + 6.25 * h - 5 * a + (g === "male" ? 5 : -161);
    const bmr = Math.round(bmrRaw / 10) * 10;
    const tdeeBase = Math.round((bmr * factor) / 10) * 10;
    // Assume typical daily workout adds ~350-450 kcal; target ~450-600 kcal deficit safely >= BMR
    const estActiveTdee = tdeeBase + 380;
    const targetMin = Math.max(bmr, Math.round((estActiveTdee - 600) / 50) * 50);
    const targetMax = Math.max(targetMin + 100, Math.round((estActiveTdee - 400) / 50) * 50);

    setForm((prev) => ({
      ...prev,
      current_weight_kg: w,
      height_cm: h,
      bmr_kcal: bmr,
      tdee_base_kcal: tdeeBase,
      daily_target_min: targetMin,
      daily_target_max: targetMax,
    }));
  };

  const handleAutoCalculate = () => {
    recalcAndApply(
      Number(form.current_weight_kg) || 70,
      Number(form.height_cm) || 172,
      Number(age) || 25,
      gender,
      activityFactor
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: form.display_name,
          start_weight_kg: Number(form.start_weight_kg),
          current_weight_kg: Number(form.current_weight_kg),
          target_weight_kg: Number(form.target_weight_kg),
          height_cm: Number(form.height_cm),
          bmr_kcal: Number(form.bmr_kcal),
          tdee_base_kcal: Number(form.tdee_base_kcal),
          daily_target_min: Number(form.daily_target_min),
          daily_target_max: Number(form.daily_target_max),
        }),
      });
      if (res.ok) {
        onSaved();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500";

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
          <h2 className="font-bold text-slate-900 dark:text-slate-100">Cài đặt mục tiêu cá nhân</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                Xuất phát (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={form.start_weight_kg}
                onChange={(e) => setForm({ ...form, start_weight_kg: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                Hiện tại (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={form.current_weight_kg}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  if (showCalc && w > 0) {
                    recalcAndApply(w, Number(form.height_cm) || 172, Number(age) || 25, gender, activityFactor);
                  } else {
                    setForm({ ...form, current_weight_kg: w });
                  }
                }}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                Mục tiêu (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={form.target_weight_kg}
                onChange={(e) => setForm({ ...form, target_weight_kg: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
          </div>

          {/* Toggle Auto Calculator */}
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 space-y-3">
            <button
              type="button"
              onClick={() => setShowCalc((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-300"
            >
              <span className="flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5" />
                Tự tính BMR / TDEE (Mifflin-St Jeor)
              </span>
              <span className="text-[11px] underline">{showCalc ? "Ẩn" : "Mở"}</span>
            </button>

            {showCalc && (
              <div className="space-y-2.5 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Giới tính</label>
                    <select
                      value={gender}
                      onChange={(e) => {
                        const g = e.target.value as "male" | "female";
                        setGender(g);
                        recalcAndApply(
                          Number(form.current_weight_kg) || 70,
                          Number(form.height_cm) || 172,
                          Number(age) || 25,
                          g,
                          activityFactor
                        );
                      }}
                      className={inputCls}
                    >
                      <option value="male">Nam</option>
                      <option value="female">Nữ</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Tuổi</label>
                    <input
                      type="number"
                      min={12}
                      max={100}
                      value={age}
                      onChange={(e) => {
                        const a = Number(e.target.value);
                        setAge(a);
                        if (a >= 10) {
                          recalcAndApply(
                            Number(form.current_weight_kg) || 70,
                            Number(form.height_cm) || 172,
                            a,
                            gender,
                            activityFactor
                          );
                        }
                      }}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">Cao (cm)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={form.height_cm}
                      onChange={(e) => {
                        const h = Number(e.target.value);
                        if (h >= 100) {
                          recalcAndApply(
                            Number(form.current_weight_kg) || 70,
                            h,
                            Number(age) || 25,
                            gender,
                            activityFactor
                          );
                        } else {
                          setForm({ ...form, height_cm: h });
                        }
                      }}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 dark:text-slate-400 block mb-1">
                    Mức sinh hoạt nền (chưa tính buổi tập riêng)
                  </label>
                  <select
                    value={activityFactor}
                    onChange={(e) => {
                      const f = Number(e.target.value);
                      setActivityFactor(f);
                      recalcAndApply(
                        Number(form.current_weight_kg) || 70,
                        Number(form.height_cm) || 172,
                        Number(age) || 25,
                        gender,
                        f
                      );
                    }}
                    className={inputCls}
                  >
                    <option value={1.2}>Ít vận động (ngồi văn phòng là chính)</option>
                    <option value={1.25}>Nhẹ (có đi lại sinh hoạt trong ngày)</option>
                    <option value={1.35}>Vừa (di chuyển / đứng nhiều)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAutoCalculate}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  Áp dụng kết quả tính vào các ô bên dưới
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">BMR (kcal)</label>
              <input
                type="number"
                value={form.bmr_kcal}
                onChange={(e) => setForm({ ...form, bmr_kcal: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                TDEE nền (kcal)
              </label>
              <input
                type="number"
                value={form.tdee_base_kcal}
                onChange={(e) => setForm({ ...form, tdee_base_kcal: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                Mốc nạp min (kcal)
              </label>
              <input
                type="number"
                value={form.daily_target_min}
                onChange={(e) => setForm({ ...form, daily_target_min: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-1">
                Mốc nạp max (kcal)
              </label>
              <input
                type="number"
                value={form.daily_target_max}
                onChange={(e) => setForm({ ...form, daily_target_max: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Lưu cài đặt
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
