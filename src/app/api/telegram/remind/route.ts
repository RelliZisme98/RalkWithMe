import { NextRequest, NextResponse } from "next/server";
import { getDashboardData } from "@/lib/db";
import { formatDateVN, formatNumber, todayISO } from "@/lib/domain";

/**
 * Optional nightly reminder endpoint (e.g. trigger at 21:00 UTC+7 via cron-job.org).
 * Protected by TELEGRAM_WEBHOOK_SECRET query param ?secret=... or header x-cron-secret.
 */
export async function GET(req: NextRequest) {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (secret) {
      const provided =
        req.nextUrl.searchParams.get("secret") || req.headers.get("x-cron-secret");
      if (provided !== secret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatIds = (process.env.TELEGRAM_ALLOWED_CHAT_ID || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!token || chatIds.length === 0) {
      return NextResponse.json(
        { error: "Thiếu TELEGRAM_BOT_TOKEN hoặc TELEGRAM_ALLOWED_CHAT_ID" },
        { status: 400 }
      );
    }

    const date = todayISO();
    const data = await getDashboardData(date);
    if (data.checkin.ai_summary) {
      return NextResponse.json({ ok: true, skipped: "Đã chốt sổ hôm nay" });
    }

    const msg = [
      `🌙 <b>Nhắc check-in tối ${formatDateVN(date)}</b>`,
      `• Hiện đã ghi: <b>${data.summary.meal_count} bữa</b> (~${formatNumber(data.summary.in_kcal_avg)} kcal) và <b>${data.summary.workout_count} buổi tập</b>.`,
      `• Gửi nốt bữa tối / ảnh Google Fit hoặc gõ <code>/summary</code> để AI chốt sổ hôm nay nhé!`,
    ].join("\n");

    await Promise.all(
      chatIds.map((chat_id) =>
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id, text: msg, parse_mode: "HTML" }),
        })
      )
    );

    return NextResponse.json({ ok: true, sent: chatIds.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi gửi nhắc nhở Telegram" },
      { status: 500 }
    );
  }
}
