import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDashboardData, upsertCheckin } from "@/lib/db";
import { generateDailySummaryWithAI } from "@/lib/gemini";

const summaryReqSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { date } = summaryReqSchema.parse(body);
    const data = await getDashboardData(date);
    const aiSummary = await generateDailySummaryWithAI(
      date,
      data.profile,
      data.summary,
      data.meals,
      data.workouts
    );
    await upsertCheckin({ log_date: date, ai_summary: aiSummary });
    return NextResponse.json({ ai_summary: aiSummary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tạo nhận xét AI cuối ngày" },
      { status: 500 }
    );
  }
}
