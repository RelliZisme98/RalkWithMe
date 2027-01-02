# Rellia Fit

Web app cá nhân theo dõi **thâm hụt calo**, **bữa ăn (text / ảnh / `Ctrl+V` AI)**, **ảnh Google Fit (AI OCR)**, **lịch check-in (Streak)** và **biểu đồ chi tiết 7 / 14 / 30 ngày** — hỗ trợ **Light / Dark Mode**, **PWA** cài trên điện thoại, và deploy mượt trên **Cloudflare Workers**.

> Repo public — ai cũng có thể clone / fork để tự dựng 1 bản riêng cho mình!

---

## Tính năng chính

* **Tổng quan ngày:** 4 thẻ KPI (Đã nạp `min–max`, Dư địa còn lại, Vận động, Thâm hụt ước tính), thanh tiến độ cân nặng, thanh **Cân sáng** (tự cập nhật tiến độ + chống trùng `body_metrics`), cảm nhận sức khỏe, cảnh báo thông minh (ốm/đau đầu, natri cao, dưới BMR) và nút **`AI chốt sổ cuối ngày`**.
* **Lịch check-in & Huy hiệu:** Lưới lịch tháng tô màu theo mức thâm hụt, đếm **Streak** liên tiếp & kỷ lục cao nhất, xem nhanh / mở nhật ký từng ngày và **9 huy hiệu / cột mốc** (Streak 3/7/14/30 ngày, Vượt chuẩn WHO 150 pts, Mốc 10.000 bước, Cột mốc 69/67/65 kg) kèm thanh tiến độ mở khóa.
* **Bữa ăn:** Upload / kéo thả / **`Ctrl + V` dán nhiều ảnh cùng lúc** (tối đa 8 ảnh) → Gemini tự cộng gộp calo `min–max`, macro (P/C/F), natri, tag & lưu album ảnh thu nhỏ (có Lightbox chuyển `← / →`). Hỗ trợ **Sửa nhanh bằng ngôn ngữ tự nhiên với AI** (*"bỏ quẩy, bỏ hành phi, Pepsi size bé..."*) và **Lưu / xóa món quen (Presets)**.
* **Lưu ảnh Cloudflare R2 *(tùy chọn, free 10 GB)*:** Khi gắn binding R2 (`IMAGES_BUCKET`), ảnh bữa ăn & Google Fit tự động upload lên R2 và chỉ lưu URL `/api/images/...` nhẹ trong Supabase Postgres. Nếu chưa bật R2, app vẫn tự fallback lưu ảnh nén inline bình thường.
* **Tập luyện:** Upload / dán **nhiều ảnh Google Fit** (tối đa 6 ảnh) → AI tự đọc số bước, km, calo, điểm nhịp tim, pace và **cảnh báo lệch ngày** kèm nút chuyển lưu đúng ngày. Hỗ trợ sửa/xóa buổi tập và nút chọn nhanh bài **Emi Wong**.
* **Biểu đồ & PT:** 4 sub-tab (*Năng lượng & Thâm hụt*, *Vận động & Nhịp tim*, *Cân nặng & Macro*, ***Thống kê & Kỷ lục***) hỗ trợ cả nút nhanh `7 / 14 / 30 ngày` lẫn lọc tùy chỉnh **`Từ ngày → Đến ngày`**, dự phóng số tuần chạm cân mục tiêu, 5 thẻ kỷ lục cá nhân (PR), tỷ lệ giữ nhịp (%) và bảng chi tiết từng ngày.
* **PWA & Web Icon:** Tích hợp sẵn favicon SVG (`src/app/icon.svg`) và icon cài app điện thoại (`public/icon.svg`, `public/manifest.json`).
* **Bot Telegram check-in trực tiếp *(tùy chọn)*:** Nhắn mô tả/ảnh món ăn, ảnh Google Fit (kèm chú thích *fit / chạy / đi bộ*), `/weight 70.1`, `/today`, `/summary` ngay trên Telegram → tự gọi Gemini phân tích & lưu thẳng Supabase (kèm endpoint `/api/telegram/remind` để nhắc tối 21h).
* **Tự tính BMR / TDEE (Mifflin-St Jeor):** Cập nhật trực tiếp (`onChange`) ngay trong form **Cài đặt mục tiêu cá nhân**.

---

## 1. Khởi tạo Database (Supabase PostgreSQL)

1. Tạo project miễn phí trên [Supabase](https://supabase.com/) (khuyến nghị region `ap-southeast-1` Singapore).
2. Vào **SQL Editor** và chạy lần lượt:
   - [supabase/schema.sql](supabase/schema.sql) — tạo bảng + view `v_daily_summary`
   - [supabase/seed.sql](supabase/seed.sql) *(tùy chọn — dữ liệu mẫu để test giao diện)*
3. Lấy thông tin kết nối tại nút **Connect**:
   - **Cho Cloudflare Workers *(khuyến nghị — chạy HTTPS `fetch`, không bao giờ `CONNECT_TIMEOUT`)*:** vào tab **Server**, lấy `SUPABASE_URL` và `SUPABASE_SECRET_KEY`.
   - **Cho local Node / Navicat Premium / pgAdmin4:** vào tab **Direct (Connection string)**:
     - Web local (`DATABASE_URL`): dùng **Transaction pooler (port `6543`)**.
     - Navicat / pgAdmin4: dùng **Session pooler (port `5432`)**, bật **SSL Mode: `require`**.

---

## 2. Chạy thử Local

```bash
npm install
cp .env.example .env.local
```

Điền biến môi trường vào `.env.local` (ưu tiên `SUPABASE_URL` + `SUPABASE_SECRET_KEY` hoặc `DATABASE_URL`), kèm `GEMINI_API_KEY` (lấy tại [aistudio.google.com/apikey](https://aistudio.google.com/apikey)), rồi chạy:

```bash
npm run dev
```

*(Nếu chưa điền DB, app vẫn tự chạy ở chế độ **Demo** với dữ liệu mẫu để xem thử ngay.)*

---

## 3. Deploy lên **Cloudflare Workers** (qua GitHub + OpenNext)

1. Đảm bảo trường `"name"` trong [wrangler.jsonc](wrangler.jsonc) trùng với tên Worker của bạn trên Cloudflare.
2. Vào **Cloudflare Dashboard → Workers & Pages → Create → Import a repository** → chọn repo GitHub của bạn:
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx wrangler deploy`
3. Vào **Settings → Variables and Secrets** và thêm 4 biến bí mật *(KHÔNG ghi vào `wrangler.jsonc` vì repo public)*:
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (`gemini-2.5-flash`)
4. Vào tab **Domains** để gắn Custom Domain (ví dụ `ralk.rellia.org`).

> **Gợi ý bảo mật:** Nếu muốn khóa riêng chỉ email của bạn được truy cập, bật **Cloudflare Zero Trust → Access → Applications** cho domain của bạn (miễn phí).

---

## Lưu ý bảo mật khi để Repo Public
* File `.env.local` đã được chặn sẵn trong `.gitignore` — luôn chạy `git status` trước khi commit.
* Mọi secret (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `GEMINI_API_KEY`) chỉ được đọc ở server-side, không bao giờ gửi xuống trình duyệt.
