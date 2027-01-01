import { NextRequest, NextResponse } from "next/server";
import { getDashboardData } from "@/lib/db";
import { todayISO } from "@/lib/domain";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const dateParam = req.nextUrl.searchParams.get("date");
    const date = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayISO();
    const data = await getDashboardData(date);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tải dữ liệu dashboard" },
      { status: 500 }
    );
  }
}
