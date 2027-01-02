"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  X,
  Upload,
  Sparkles,
  Loader2,
  Save,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CalendarArrowUp,
  Plus,
} from "lucide-react";
import { compressImageFile, parseImageUrls, serializeImageUrls } from "@/lib/imageUtils";
import { formatDateVN } from "@/lib/domain";
import type { Workout, WorkoutSource, WorkoutType } from "@/lib/types";

interface WorkoutModalProps {
  logDate: string;
  initialWorkout?: Workout | null;
  onClose: () => void;
  onSaved: (targetDate?: string) => void;
}

interface ImageEntry {
  url: string;
  mimeType: string;
}

export default function WorkoutModal({ logDate, initialWorkout, onClose, onSaved }: WorkoutModalProps) {
  const [workoutType, setWorkoutType] = useState<WorkoutType>(initialWorkout?.workout_type || "walk_run");
  const [source, setSource] = useState<WorkoutSource>(initialWorkout?.source || "google_fit_img");
  const [title, setTitle] = useState(initialWorkout?.title || "Chạy nhẹ / đi bộ chiều (Google Fit)");
  const [videoUrl, setVideoUrl] = useState(initialWorkout?.video_url || "");
  const [durationMin, setDurationMin] = useState(initialWorkout?.duration_min ?? 60);
  const [distanceKm, setDistanceKm] = useState<string>(
    initialWorkout?.distance_km ? String(initialWorkout.distance_km) : ""
  );
  const [steps, setSteps] = useState<string>(
    initialWorkout?.steps ? String(initialWorkout.steps) : ""
  );
  const [heartPoints, setHeartPoints] = useState<string>(
    initialWorkout?.heart_points ? String(initialWorkout.heart_points) : ""
  );
  const [pace, setPace] = useState(initialWorkout?.pace || "");
  const [startTime, setStartTime] = useState(initialWorkout?.start_time || "");
  const [endTime, setEndTime] = useState(initialWorkout?.end_time || "");
  const [kcalMin, setKcalMin] = useState(initialWorkout?.kcal_min ?? 300);
  const [kcalMax, setKcalMax] = useState(initialWorkout?.kcal_max ?? 350);
  const [detectedDate, setDetectedDate] = useState<string | null>(initialWorkout?.detected_date || null);
  const [saveDate, setSaveDate] = useState<string>(initialWorkout?.log_date || logDate);
  const [aiNotes, setAiNotes] = useState("");
  const [images, setImages] = useState<ImageEntry[]>(() =>
    parseImageUrls(initialWorkout?.image_url).map((url) => ({ url, mimeType: "image/jpeg" }))
  );
  const [showAdvanced, setShowAdvanced] = useState(Boolean(initialWorkout));
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFiles = useCallback(async (fileList: File[]) => {
    const valid = fileList.filter((f) => f.type.startsWith("image/"));
    if (valid.length === 0) {
      setError("Vui lòng chọn file ảnh (JPG, PNG, WEBP...).");
      return;
    }
    const added: ImageEntry[] = [];
    for (const file of valid.slice(0, 6)) {
      if (file.size > 12 * 1024 * 1024) continue;
      try {
        const { dataUrl, mimeType } = await compressImageFile(file, 960, 0.78);
        added.push({ url: dataUrl, mimeType });
      } catch {
        // skip invalid
      }
    }
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added].slice(0, 6));
      setError(null);
    }
  }, []);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const f = items[i].getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        loadFiles(files);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [loadFiles]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) loadFiles(files);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) loadFiles(files);
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAnalyzeScreenshot = async () => {
    const inlineImages = images
      .filter((img) => img.url.startsWith("data:image/"))
      .map((img) => ({ base64: img.url, mime_type: img.mimeType }));

    if (inlineImages.length === 0) {
      setError("Vui lòng chọn hoặc dán (Ctrl+V) ít nhất 1 ảnh Google Fit mới.");
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: inlineImages,
          note: title,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi đọc ảnh");
      const r = data.result;
      setTitle(r.title || title);
      setSource("google_fit_img");
      setWorkoutType("walk_run");
      setDurationMin(r.duration_min || 0);
      setDistanceKm(r.distance_km !== null ? String(r.distance_km) : "");
      setSteps(r.steps !== null ? String(r.steps) : "");
      setHeartPoints(r.heart_points !== null ? String(r.heart_points) : "");
      setPace(r.pace || "");
      setStartTime(r.start_time || "");
      setEndTime(r.end_time || "");
      setKcalMin(r.kcal_min || 0);
      setKcalMax(r.kcal_max || r.kcal_min || 0);
      setDetectedDate(r.detected_date || null);
      setAiNotes(r.ai_notes || "");
      setShowAdvanced(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi AI");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async (e: React.FormEvent, overrideDate?: string) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tên buổi tập.");
      return;
    }
    const targetDate = overrideDate || saveDate;
    setSaving(true);
    setError(null);
    try {
      const uploadedUrls = await Promise.all(
        images.map(async (img) => {
          if (!img.url.startsWith("data:image/")) return img.url;
          const upRes = await fetch("/api/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image_base64: img.url,
              mime_type: img.mimeType || "image/jpeg",
              folder: "workouts",
            }),
          });
          if (upRes.ok) {
            const upData = await upRes.json();
            if (upData?.url) return String(upData.url);
          }
          return img.url;
        })
      );

      const payload = {
        ...(initialWorkout ? { id: initialWorkout.id } : {}),
        log_date: targetDate,
        workout_type: workoutType,
        source,
        title: title.trim(),
        video_url: videoUrl.trim() || null,
        image_url: serializeImageUrls(uploadedUrls),
        start_time: startTime || null,
        end_time: endTime || null,
        duration_min: Number(durationMin) || 0,
        distance_km: distanceKm ? Number(distanceKm) : null,
        steps: steps ? Number(steps) : null,
        heart_points: heartPoints ? Number(heartPoints) : null,
        pace: pace || null,
        kcal_min: Number(kcalMin) || 0,
        kcal_max: Math.max(Number(kcalMin) || 0, Number(kcalMax) || 0),
        detected_date: detectedDate,
      };
      const res = await fetch("/api/workouts", {
        method: initialWorkout ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu thất bại");
      onSaved(targetDate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu buổi tập");
    } finally {
      setSaving(false);
    }
  };

  const isDateMismatch = detectedDate && detectedDate !== saveDate;
  const inputCls =
    "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500";

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-5 py-3.5 flex items-center justify-between z-10">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-slate-100">
              {initialWorkout ? "Sửa buổi tập" : "Thêm buổi tập"}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Chọn nhiều ảnh Google Fit hoặc nhấn{" "}
              <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px]">
                Ctrl + V
              </kbd>{" "}
              (tối đa 6 ảnh)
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
            <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          {isDateMismatch && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs rounded-xl px-3 py-2.5 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <strong>Phát hiện lệch ngày!</strong> Ảnh Google Fit ghi ngày{" "}
                  <span className="font-semibold">{formatDateVN(detectedDate)}</span>, còn form đang lưu vào{" "}
                  <span className="font-semibold">{formatDateVN(saveDate)}</span>.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveDate(detectedDate)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition"
              >
                <CalendarArrowUp className="w-3.5 h-3.5" />
                Chuyển lưu vào đúng ngày {formatDateVN(detectedDate)}
              </button>
            </div>
          )}

          {/* Multi-Screenshot Drop / Paste Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-3.5 transition ${
              isDragging
                ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                : "border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/40 dark:bg-indigo-950/20"
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFile}
              className="hidden"
            />
            {images.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {images.map((img, idx) => (
                    <div key={idx} className="relative shrink-0">
                      <img
                        src={img.url}
                        alt={`Google Fit ${idx + 1}`}
                        className="h-24 w-auto max-w-[100px] rounded-xl border border-indigo-200 dark:border-indigo-800 object-cover bg-white dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="absolute -top-1.5 -right-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full p-0.5 text-slate-500 hover:text-rose-600"
                        title="Xóa ảnh"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {images.length < 6 && (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="h-24 w-16 rounded-xl border-2 border-dashed border-indigo-300 dark:border-indigo-700 flex flex-col items-center justify-center gap-0.5 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100/50 dark:hover:bg-indigo-900/30 transition text-[10px] font-semibold"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleAnalyzeScreenshot}
                  disabled={analyzing}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-indigo-700 disabled:opacity-50"
                >
                  {analyzing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  {analyzing ? "Đang đọc ảnh..." : `AI đọc ${images.length} ảnh Google Fit`}
                </button>

                {aiNotes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                    {aiNotes}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Chọn / Kéo thả / Ctrl+V nhiều ảnh Google Fit
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tối đa 6 ảnh · tự lưu R2 & đọc bước, km, calo
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-indigo-700 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" /> Chọn ảnh
                </button>
              </div>
            )}
          </div>

          {/* Core Compact Fields */}
          <div>
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
              Tên buổi tập
            </label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Phút tập
              </label>
              <input
                type="number"
                min={0}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className={`${inputCls} font-bold`}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                Calo min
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
                Calo max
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

          {/* Collapsible Extra Details */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 py-1.5"
            >
              <span>Chi tiết (km / bước / nhịp tim / YouTube)</span>
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showAdvanced && (
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Loại buổi tập
                    </label>
                    <select
                      value={workoutType}
                      onChange={(e) => {
                        const val = e.target.value as WorkoutType;
                        setWorkoutType(val);
                        if (val === "emi_wong") setSource("youtube");
                      }}
                      className={inputCls}
                    >
                      <option value="walk_run">Đi bộ / Chạy nhẹ</option>
                      <option value="emi_wong">Emi Wong (tại nhà)</option>
                      <option value="cardio">Cardio khác</option>
                      <option value="strength">Tập sức mạnh</option>
                      <option value="other">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Pace TB
                    </label>
                    <input
                      type="text"
                      value={pace}
                      onChange={(e) => setPace(e.target.value)}
                      placeholder="11:40/km"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Km
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(e.target.value)}
                      placeholder="6.51"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Số bước
                    </label>
                    <input
                      type="number"
                      value={steps}
                      onChange={(e) => setSteps(e.target.value)}
                      placeholder="9096"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                      Nhịp tim (pts)
                    </label>
                    <input
                      type="number"
                      value={heartPoints}
                      onChange={(e) => setHeartPoints(e.target.value)}
                      placeholder="77"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                    Link YouTube (nếu có)
                  </label>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className={inputCls}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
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
              Lưu buổi tập
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
