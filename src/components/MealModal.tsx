"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  X,
  Sparkles,
  Camera,
  Loader2,
  Save,
  ImagePlus,
  ChevronDown,
  ChevronUp,
  BookmarkPlus,
  Check,
} from "lucide-react";
import { MEAL_TYPE_LABELS, getSuggestedMealType } from "@/lib/domain";
import { compressImageFile } from "@/lib/imageUtils";
import type { Meal, MealType, SodiumLevel } from "@/lib/types";

interface MealModalProps {
  logDate: string;
  initialMeal?: Meal | null;
  autoFocusPhoto?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function MealModal({
  logDate,
  initialMeal,
  autoFocusPhoto = false,
  onClose,
  onSaved,
}: MealModalProps) {
  const [mealType, setMealType] = useState<MealType>(
    initialMeal?.meal_type || getSuggestedMealType()
  );
  const [description, setDescription] = useState(initialMeal?.description || "");
  const [kcalMin, setKcalMin] = useState(initialMeal?.kcal_min ?? 0);
  const [kcalMax, setKcalMax] = useState(initialMeal?.kcal_max ?? 0);
  const [proteinG, setProteinG] = useState(initialMeal?.protein_g ?? 0);
  const [carbsG, setCarbsG] = useState(initialMeal?.carbs_g ?? 0);
  const [fatG, setFatG] = useState(initialMeal?.fat_g ?? 0);
  const [sodium, setSodium] = useState<SodiumLevel>(initialMeal?.sodium_level || "normal");
  const [tagsText, setTagsText] = useState((initialMeal?.tags || []).join(", "));
  const [aiNotes, setAiNotes] = useState(initialMeal?.ai_notes || "");
  const [imagePreview, setImagePreview] = useState<string | null>(initialMeal?.image_url || null);
  const [imageMime, setImageMime] = useState<string | null>(initialMeal?.image_url ? "image/jpeg" : null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetSaved, setPresetSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn file ảnh (JPG, PNG, WEBP...).");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError("Ảnh tối đa 12 MB.");
      return;
    }
    try {
      const { dataUrl, mimeType } = await compressImageFile(file, 960, 0.72);
      setImagePreview(dataUrl);
      setImageMime(mimeType);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xử lý được ảnh.");
    }
  }, []);

  // Auto-open picker if clicked "Ảnh món AI"
  useEffect(() => {
    if (autoFocusPhoto && fileRef.current) {
      const t = setTimeout(() => fileRef.current?.click(), 120);
      return () => clearTimeout(t);
    }
  }, [autoFocusPhoto]);

  // Allow Ctrl + V image paste anywhere inside the modal
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [loadFile]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  const handleAnalyze = async () => {
    if (!description.trim() && !imagePreview) {
      setError("Hãy dán ảnh (Ctrl+V), tải ảnh món ăn hoặc nhập mô tả trước khi bấm phân tích AI.");
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          image_base64: imagePreview,
          mime_type: imageMime || "image/jpeg",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Không phân tích được");
      const r = data.result;
      setDescription(r.description || description);
      setKcalMin(r.kcal_min);
      setKcalMax(r.kcal_max);
      setProteinG(r.protein_g);
      setCarbsG(r.carbs_g);
      setFatG(r.fat_g);
      setSodium(r.sodium_level);
      setTagsText((r.tags || []).join(", "));
      setAiNotes(r.ai_notes || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi AI");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveAsPreset = async () => {
    if (!description.trim()) {
      setError("Nhập tên món trước khi lưu làm món quen.");
      return;
    }
    setSavingPreset(true);
    setError(null);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch("/api/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "meal",
          name: description.trim(),
          meal_type: mealType,
          kcal_min: Number(kcalMin) || 0,
          kcal_max: Math.max(Number(kcalMin) || 0, Number(kcalMax) || 0),
          protein_g: Number(proteinG) || 0,
          carbs_g: Number(carbsG) || 0,
          fat_g: Number(fatG) || 0,
          sodium_level: sodium,
          tags,
        }),
      });
      if (!res.ok) throw new Error("Không thể lưu món quen");
      setPresetSaved(true);
      onSaved();
      setTimeout(() => setPresetSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu món quen");
    } finally {
      setSavingPreset(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError("Vui lòng nhập tên / mô tả món ăn (hoặc bấm AI phân tích ảnh).");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      let finalImageUrl: string | null = imagePreview || null;
      if (finalImageUrl && finalImageUrl.startsWith("data:image/")) {
        const upRes = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image_base64: finalImageUrl,
            mime_type: imageMime || "image/jpeg",
            folder: "meals",
          }),
        });
        if (upRes.ok) {
          const upData = await upRes.json();
          if (upData?.url) finalImageUrl = upData.url;
        }
      }

      const payload = {
        ...(initialMeal ? { id: initialMeal.id } : { log_date: logDate }),
        meal_type: mealType,
        description: description.trim(),
        image_url: finalImageUrl,
        kcal_min: Number(kcalMin) || 0,
        kcal_max: Math.max(Number(kcalMin) || 0, Number(kcalMax) || 0),
        protein_g: Number(proteinG) || 0,
        carbs_g: Number(carbsG) || 0,
        fat_g: Number(fatG) || 0,
        sodium_level: sodium,
        tags,
        ai_notes: aiNotes.trim() || null,
      };

      const res = await fetch("/api/meals", {
        method: initialMeal ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu thất bại");
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu bữa ăn");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500";

  const hasMacroSummary = proteinG > 0 || carbsG > 0 || fatG > 0 || tagsText.trim().length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-5 py-3.5 flex items-center justify-between z-10">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-slate-100 text-base">
              {initialMeal ? "Sửa bữa ăn" : "Thêm bữa ăn"}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Nhập mô tả, chọn ảnh hoặc nhấn <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px]">Ctrl + V</kbd> để dán ảnh
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {error && (
            <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs rounded-xl px-3 py-2.5">
              {error}
            </div>
          )}

          {/* Meal Type Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(MEAL_TYPE_LABELS) as MealType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMealType(t)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                  mealType === t
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {MEAL_TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          {/* Photo Drop / Paste Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-3.5 transition ${
              isDragging
                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
                : "border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20"
            }`}
          >
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
            {imagePreview ? (
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  <img
                    src={imagePreview}
                    alt="Ảnh món ăn"
                    className="h-20 w-20 rounded-xl border border-emerald-200 dark:border-emerald-800 object-cover bg-white dark:bg-slate-800 shadow-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImagePreview(null);
                      setImageMime(null);
                    }}
                    className="absolute -top-2 -right-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full p-0.5 text-slate-500 dark:text-slate-300 hover:text-rose-600 shadow-sm"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    Ảnh sẽ được lưu kèm bữa ăn
                  </div>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    <Camera className="w-3 h-3" /> Đổi ảnh
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      Kéo thả / Chọn / Ctrl+V dán ảnh
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tự nén nhẹ để lưu & xem lại
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 shrink-0"
                >
                  <Camera className="w-3.5 h-3.5" /> Chọn ảnh
                </button>
              </div>
            )}
          </div>

          {/* Description + Primary AI Button */}
          <div className="space-y-2">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="VD: Cơm + thịt bê xào hành tây sả + pepsi chanh 0 calo"
              className={inputCls}
            />
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-indigo-700 disabled:opacity-60 shadow-sm transition"
            >
              {analyzing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
              {analyzing
                ? "AI đang phân tích..."
                : imagePreview
                  ? "AI phân tích ảnh & tính calo"
                  : "AI ước tính calo từ mô tả"}
            </button>
          </div>

          {/* Compact Kcal min-max */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Calo min (kcal)
              </label>
              <input
                type="number"
                min={0}
                value={kcalMin}
                onChange={(e) => setKcalMin(Number(e.target.value))}
                className={`${inputCls} font-bold`}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Calo max (kcal)
              </label>
              <input
                type="number"
                min={0}
                value={kcalMax}
                onChange={(e) => setKcalMax(Number(e.target.value))}
                className={`${inputCls} font-bold`}
              />
            </div>
          </div>

          {/* Quick summary badge if AI already filled macros */}
          {!showAdvanced && (hasMacroSummary || aiNotes) && (
            <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 space-y-1">
              {hasMacroSummary && (
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-medium">
                  <span className="text-emerald-600 dark:text-emerald-400">Đạm {proteinG}g</span>
                  <span className="text-amber-600 dark:text-amber-400">Carb {carbsG}g</span>
                  <span className="text-rose-600 dark:text-rose-400">Béo {fatG}g</span>
                  {sodium === "high" && <span className="text-amber-500">· Natri cao</span>}
                </div>
              )}
              {aiNotes && <div className="text-slate-500 dark:text-slate-400">{aiNotes}</div>}
            </div>
          )}

          {/* Collapsible Advanced Section */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 py-1.5"
            >
              <span>Nâng cao (Macro / Natri / Tag / Ghi chú AI)</span>
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showAdvanced && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Đạm (g)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={proteinG}
                      onChange={(e) => setProteinG(Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Tinh bột (g)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={carbsG}
                      onChange={(e) => setCarbsG(Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Béo (g)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={fatG}
                      onChange={(e) => setFatG(Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Mức natri
                    </label>
                    <select
                      value={sodium}
                      onChange={(e) => setSodium(e.target.value as SodiumLevel)}
                      className={inputCls}
                    >
                      <option value="low">Thấp (nhạt)</option>
                      <option value="normal">Bình thường</option>
                      <option value="high">Cao (dễ giữ nước)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Tag (cách bằng dấu phẩy)
                    </label>
                    <input
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      placeholder="chiên, đồ uống ngọt"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                    Ghi chú / Nhận xét AI
                  </label>
                  <input
                    type="text"
                    value={aiNotes}
                    onChange={(e) => setAiNotes(e.target.value)}
                    placeholder="VD: Không quẩy, không hành phi..."
                    className={inputCls}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSaveAsPreset}
              disabled={savingPreset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
            >
              {presetSaved ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              {presetSaved ? "Đã lưu món quen!" : "Lưu làm món quen"}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 shadow-sm"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Lưu bữa ăn
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
