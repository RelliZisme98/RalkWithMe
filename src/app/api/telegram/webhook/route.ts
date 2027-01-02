import { NextRequest, NextResponse } from "next/server";
import {
  addMeal,
  addWorkout,
  getDashboardData,
  upsertCheckin,
} from "@/lib/db";
import { formatDateVN, formatNumber, getSuggestedMealType, todayISO } from "@/lib/domain";
import {
  analyzeMealWithAI,
  analyzeWorkoutImageWithAI,
  generateDailySummaryWithAI,
} from "@/lib/gemini";
import { getR2Bucket } from "@/lib/r2";

interface TelegramPhotoSize {
  file_id: string;
  file_size?: number;
}

interface TelegramUpdate {
  message?: {
    chat: { id: number };
    text?: string;
    caption?: string;
    photo?: TelegramPhotoSize[];
  };
}

function getBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token || null;
}

function isChatAllowed(chatId: number): boolean {
  const raw = process.env.TELEGRAM_ALLOWED_CHAT_ID?.trim();
  if (!raw) return true; // If unset, allow first-time setup (recommend setting it!)
  const allowed = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(String(chatId));
}

async function sendTelegramMessage(chatId: number, text: string): Promise<void> {
  const token = getBotToken();
  if (!token) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
    }),
  });
}

async function downloadTelegramPhoto(fileId: string): Promise<{
  base64: string;
  bytes: Uint8Array;
  mimeType: string;
}> {
  const token = getBotToken();
  if (!token) throw new Error("Thiếu TELEGRAM_BOT_TOKEN");

  const metaRes = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`);
  const metaJson = (await metaRes.json()) as { ok: boolean; result?: { file_path?: string } };
  const filePath = metaJson.result?.file_path;
  if (!metaJson.ok || !filePath) {
    throw new Error("Không lấy được đường dẫn ảnh từ Telegram.");
  }

  const fileRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
  if (!fileRes.ok) throw new Error("Không tải được ảnh từ Telegram.");

  const buffer = await fileRes.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Convert ArrayBuffer to base64 safely in both Node and Cloudflare Workers
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 = btoa(binary);
  const mimeType = filePath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
  return { base64, bytes, mimeType };
}

async function maybeUploadToR2(
  bytes: Uint8Array,
  mimeType: string,
  folder: "meals" | "workouts",
  date: string
): Promise<string | null> {
  const bucket = await getR2Bucket();
  if (!bucket) return null;
  const ext = mimeType === "image/png" ? "png" : "jpg";
  const key = `${folder}/${date}/${crypto.randomUUID()}.${ext}`;
  await bucket.put(key, bytes, { httpMetadata: { contentType: mimeType } });
  return `/api/images/${key}`;
}

export async function POST(req: NextRequest) {
  try {
    // Optional secret token verification set via setWebhook
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (secret) {
      const header = req.headers.get("x-telegram-bot-api-secret-token");
      if (header !== secret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const update = (await req.json()) as TelegramUpdate;
    const msg = update.message;
    if (!msg?.chat?.id) {
      return NextResponse.json({ ok: true });
    }

    const chatId = msg.chat.id;
    if (!isChatAllowed(chatId)) {
      await sendTelegramMessage(
        chatId,
        `⛔ Chat ID <code>${chatId}</code> chưa được cấp quyền.\nThêm ID này vào biến <code>TELEGRAM_ALLOWED_CHAT_ID</code> trên Cloudflare để dùng.`
      );
      return NextResponse.json({ ok: true });
    }

    const date = todayISO();
    const rawText = (msg.text || msg.caption || "").trim();
    const lower = rawText.toLowerCase();

    // 1. /start or /help
    if (lower === "/start" || lower === "/help") {
      await sendTelegramMessage(
        chatId,
        [
          `👋 <b>Rellia Fit Bot sẵn sàng!</b> (Chat ID: <code>${chatId}</code>)`,
          ``,
          `• Gửi <b>mô tả hoặc ảnh món ăn</b> → AI tự tính calo & lưu vào Supabase.`,
          `• Gửi <b>ảnh Google Fit</b> kèm chú thích <i>"fit"</i> / <i>"chạy"</i> / <i>"đi bộ"</i> → AI đọc bước, km, calo & lưu buổi tập.`,
          `• <code>/weight 70.2</code> hoặc <i>"cân 70.2"</i> → cập nhật cân nặng sáng.`,
          `• <code>/today</code> → xem tổng kết & dư địa hôm nay.`,
          `• <code>/summary</code> → AI chốt sổ & nhận xét cuối ngày.`,
        ].join("\n")
      );
      return NextResponse.json({ ok: true });
    }

    // 2. /today or /status
    if (lower === "/today" || lower === "/status") {
      const data = await getDashboardData(date);
      const { summary, profile } = data;
      const remainAvg = Math.round(
        (profile.daily_target_min - summary.in_kcal_max + (profile.daily_target_max - summary.in_kcal_min)) / 2
      );
      await sendTelegramMessage(
        chatId,
        [
          `📊 <b>Tổng quan ${formatDateVN(date)}</b>`,
          `• Đã nạp (${summary.meal_count} bữa): <b>${formatNumber(summary.in_kcal_min)}–${formatNumber(summary.in_kcal_max)}</b> kcal (TB ${formatNumber(summary.in_kcal_avg)})`,
          `• Vận động (${summary.workout_count} buổi): <b>${formatNumber(summary.out_kcal_avg)}</b> kcal (${formatNumber(summary.total_steps)} bước)`,
          `• Thâm hụt ước tính: <b>${summary.deficit_avg > 0 ? "+" : ""}${formatNumber(summary.deficit_avg)}</b> kcal`,
          `• Dư địa còn lại: <b>${remainAvg >= 0 ? `${formatNumber(remainAvg)} kcal` : "Đã chạm trần"}</b>`,
        ].join("\n")
      );
      return NextResponse.json({ ok: true });
    }

    // 3. /summary or /chot
    if (lower === "/summary" || lower === "/chot") {
      const data = await getDashboardData(date);
      const aiSummary = await generateDailySummaryWithAI(
        date,
        data.profile,
        data.summary,
        data.meals,
        data.workouts
      );
      await upsertCheckin({ log_date: date, ai_summary: aiSummary });
      await sendTelegramMessage(
        chatId,
        `✨ <b>Chốt sổ ${formatDateVN(date)}</b>\n\n${aiSummary}`
      );
      return NextResponse.json({ ok: true });
    }

    // 4. Weight update: "/weight 70.1" or "cân 70.1"
    const weightMatch = rawText.match(/^(?:\/weight|cân|can)\s+(\d{2,3}(?:[.,]\d{1,2})?)/i);
    if (weightMatch) {
      const weight = Number(weightMatch[1].replace(",", "."));
      await upsertCheckin({ log_date: date, weight_kg: weight });
      await sendTelegramMessage(
        chatId,
        `⚖️ Đã lưu cân sáng ngày ${formatDateVN(date)}: <b>${weight} kg</b>`
      );
      return NextResponse.json({ ok: true });
    }

    // 5. Photo message (Google Fit screenshot OR Meal photo)
    if (msg.photo && msg.photo.length > 0) {
      const bestPhoto = msg.photo[msg.photo.length - 1];
      const { base64, bytes, mimeType } = await downloadTelegramPhoto(bestPhoto.file_id);
      const isWorkoutPhoto =
        /(google\s*fit|fit\b|bước|buoc|chạy|chay|đi bộ|di bo|km\b|workout|tập|tap)/i.test(rawText);

      if (isWorkoutPhoto) {
        const result = await analyzeWorkoutImageWithAI(base64, mimeType, rawText);
        const targetDate = result.detected_date || date;
        const imageUrl = await maybeUploadToR2(bytes, mimeType, "workouts", targetDate);
        await addWorkout({
          log_date: targetDate,
          workout_type: "walk_run",
          source: "google_fit_img",
          title: result.title,
          image_url: imageUrl,
          start_time: result.start_time,
          end_time: result.end_time,
          duration_min: result.duration_min,
          distance_km: result.distance_km,
          steps: result.steps,
          heart_points: result.heart_points,
          pace: result.pace,
          kcal_min: result.kcal_min,
          kcal_max: result.kcal_max,
          detected_date: result.detected_date,
        });
        const mismatchNote =
          result.detected_date && result.detected_date !== date
            ? `\n⚠️ <i>Phát hiện ngày trên ảnh là ${formatDateVN(result.detected_date)} — đã tự lưu vào đúng ngày đó!</i>`
            : "";
        await sendTelegramMessage(
          chatId,
          [
            `🏃 <b>Đã lưu buổi tập (${formatDateVN(targetDate)})</b>`,
            `• ${result.title}`,
            `• ${result.duration_min} phút${result.distance_km ? ` · ${result.distance_km} km` : ""}${result.steps ? ` · ${formatNumber(result.steps)} bước` : ""}`,
            `• Calo: <b>${formatNumber(result.kcal_min)}${result.kcal_max !== result.kcal_min ? `–${formatNumber(result.kcal_max)}` : ""} kcal</b>${result.heart_points ? ` · ${result.heart_points} pts` : ""}`,
            mismatchNote,
          ]
            .filter(Boolean)
            .join("\n")
        );
        return NextResponse.json({ ok: true });
      }

      // Otherwise treat photo as a meal
      const result = await analyzeMealWithAI(rawText, base64, mimeType);
      const imageUrl = await maybeUploadToR2(bytes, mimeType, "meals", date);
      const mealType = getSuggestedMealType();
      await addMeal({
        log_date: date,
        meal_type: mealType,
        description: result.description,
        image_url: imageUrl,
        kcal_min: result.kcal_min,
        kcal_max: result.kcal_max,
        protein_g: result.protein_g,
        carbs_g: result.carbs_g,
        fat_g: result.fat_g,
        sodium_level: result.sodium_level,
        tags: result.tags,
        ai_notes: result.ai_notes || null,
      });
      const updated = await getDashboardData(date);
      await sendTelegramMessage(
        chatId,
        [
          `🍽️ <b>Đã lưu bữa ăn (${formatDateVN(date)})</b>`,
          `• ${result.description}`,
          `• <b>${formatNumber(result.kcal_min)}–${formatNumber(result.kcal_max)} kcal</b> (P ${result.protein_g}g · C ${result.carbs_g}g · F ${result.fat_g}g)`,
          result.ai_notes ? `• <i>${result.ai_notes}</i>` : "",
          `• Tổng nạp hôm nay: <b>~${formatNumber(updated.summary.in_kcal_avg)} kcal</b>`,
        ]
          .filter(Boolean)
          .join("\n")
      );
      return NextResponse.json({ ok: true });
    }

    // 6. Plain text meal description
    if (rawText) {
      const result = await analyzeMealWithAI(rawText);
      const mealType = getSuggestedMealType();
      await addMeal({
        log_date: date,
        meal_type: mealType,
        description: result.description,
        kcal_min: result.kcal_min,
        kcal_max: result.kcal_max,
        protein_g: result.protein_g,
        carbs_g: result.carbs_g,
        fat_g: result.fat_g,
        sodium_level: result.sodium_level,
        tags: result.tags,
        ai_notes: result.ai_notes || null,
      });
      const updated = await getDashboardData(date);
      await sendTelegramMessage(
        chatId,
        [
          `🍽️ <b>Đã lưu bữa ăn (${formatDateVN(date)})</b>`,
          `• ${result.description}`,
          `• <b>${formatNumber(result.kcal_min)}–${formatNumber(result.kcal_max)} kcal</b> (P ${result.protein_g}g · C ${result.carbs_g}g · F ${result.fat_g}g)`,
          result.ai_notes ? `• <i>${result.ai_notes}</i>` : "",
          `• Tổng nạp hôm nay: <b>~${formatNumber(updated.summary.in_kcal_avg)} kcal</b> | Thâm hụt: <b>${updated.summary.deficit_avg > 0 ? "+" : ""}${formatNumber(updated.summary.deficit_avg)} kcal</b>`,
        ]
          .filter(Boolean)
          .join("\n")
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Telegram webhook error" },
      { status: 500 }
    );
  }
}
