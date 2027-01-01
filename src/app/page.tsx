import DashboardClient from "@/components/DashboardClient";
import { getDashboardData } from "@/lib/db";
import { todayISO } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  try {
    const initialData = await getDashboardData(todayISO());
    return <DashboardClient initialData={initialData} />;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("HomePage DB Error:", err);
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-rose-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="text-rose-600 font-bold text-lg">
            Chưa kết nối được Supabase PostgreSQL
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Lỗi chi tiết từ server:
          </p>
          <pre className="text-xs bg-slate-900 text-rose-200 p-3.5 rounded-xl overflow-x-auto whitespace-pre-wrap break-words">
            {message}
          </pre>
          <div className="text-xs text-slate-600 space-y-1.5 border-t border-slate-100 pt-3">
            <div className="font-semibold text-slate-800">Kiểm tra nhanh 3 mục:</div>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                Nếu báo <code className="bg-slate-100 px-1 rounded">password authentication failed</code>:
                kiểm tra mật khẩu trong <code>.env.local</code> đã xóa dấu <code>[ ]</code> và URL-encode ký tự đặc biệt (<code>@</code> → <code>%40</code>, <code>#</code> → <code>%23</code>, <code>%</code> → <code>%25</code>...).
              </li>
              <li>
                Nếu báo <code className="bg-slate-100 px-1 rounded">relation &quot;daily_checkins&quot; does not exist</code>:
                bạn chưa chạy <code>supabase/schema.sql</code> trong Navicat / Supabase SQL Editor.
              </li>
              <li>
                Sau khi sửa <code>.env.local</code>, nhớ <code>Ctrl + C</code> rồi chạy lại <code>npm run dev</code>.
              </li>
            </ul>
          </div>
        </div>
      </main>
    );
  }
}
