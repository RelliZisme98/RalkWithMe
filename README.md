# Rellia Fit

Web app cá nhân theo dõi **thâm hụt calo**, **bữa ăn (text / ảnh / `Ctrl+V` AI)**, **ảnh Google Fit (AI OCR)**, **lịch check-in (Streak)** và **biểu đồ chi tiết 7 / 14 / 30 ngày** — hỗ trợ cả **Light / Dark Mode** và **PWA** cài trên điện thoại.

> Repo public — ai cũng có thể clone / fork để tự dựng 1 bản riêng cho mình!

---

## Tính năng chính

* **Tổng quan ngày:** 4 thẻ KPI (Đã nạp `min–max`, Dư địa còn lại, Vận động, Thâm hụt ước tính), thanh tiến độ cân nặng, thanh **Cân sáng** (tự cập nhật tiến độ + chống trùng `body_metrics`), cảm nhận sức khỏe, cảnh báo thông minh (ốm/đau đầu, natri cao, dưới BMR) và nút **`AI chốt sổ cuối ngày`**.
* **Lịch check-in:** Lưới lịch tháng tô màu theo mức thâm hụt, đếm **Streak** liên tiếp, icon ngày tập luyện và bấm vào từng ngày để xem nhanh/mở nhật ký.
* **Bữa ăn:** Upload / kéo thả / **`Ctrl + V` dán ảnh** món ăn → Gemini tự tính calo `min–max`, macro (P/C/F), natri, tag & lưu ảnh thu nhỏ (có Lightbox xem lớn). Hỗ trợ **Sửa nhanh bằng AI** (*"bỏ quẩy, bỏ hành phi, Pepsi size bé..."*) và **Lưu làm món quen (Presets)**.
* **Tập luyện:** Upload / dán ảnh **Google Fit** → AI tự đọc số bước, km, calo, điểm nhịp tim, pace và **cảnh báo lệch ngày** kèm nút chuyển lưu đúng ngày. Hỗ trợ sửa/xóa buổi tập và nút chọn nhanh bài **Emi Wong**.
* **Biểu đồ & PT:** 3 sub-tab (*Năng lượng & Thâm hụt*, *Vận động & Nhịp tim*, *Cân nặng & Macro*) lọc theo `7 / 14 / 30 ngày`, dự phóng số tuần chạm cân mục tiêu.
* **Tự tính BMR / TDEE (Mifflin-St Jeor):** Cập nhật trực tiếp (`onChange`) ngay trong form **Cài đặt mục tiêu cá nhân**.

---

## 1. Khởi tạo Database (Supabase PostgreSQL)

1. Tạo project miễn phí trên [Supabase](https://supabase.com/) (khuyến nghị region `ap-southeast-1` Singapore).
2. Vào **SQL Editor** và chạy lần lượt:
   - [supabase/schema.sql](supabase/schema.sql) — tạo bảng + view `v_daily_summary`
   - [supabase/seed.sql](supabase/seed.sql) *(tùy chọn — dữ liệu mẫu để test giao diện)*
3. Lấy connection string tại **Connect → Direct (Connection string)**:
   - **Web app (`DATABASE_URL`):** dùng **Transaction pooler (port `6543`)**.
   - **pgAdmin4 / Navicat Premium:** dùng **Session pooler (port `5432`)**, bật **SSL Mode: `require`**.

---

## 2. Chạy thử Local

```bash
npm install
cp .env.example .env.local
```

Điền `DATABASE_URL` và `GEMINI_API_KEY` (lấy tại [aistudio.google.com/apikey](https://aistudio.google.com/apikey)) vào `.env.local`, rồi chạy:

```bash
npm run dev
```

*(Nếu chưa điền `DATABASE_URL`, app vẫn tự chạy ở chế độ **Demo** với dữ liệu mẫu để xem thử ngay.)*

---

## 3. Deploy lên **Cloudflare Workers** (hỗ trợ OpenNext)

1. Cài package adapter cho Cloudflare:
   ```bash
   npm install -D @opennextjs/cloudflare wrangler
   ```
2. Build & deploy từ máy (hoặc kết nối repo GitHub trên Cloudflare Workers Builds):
   ```bash
   npx opennextjs-cloudflare build
   npx wrangler deploy
   ```
3. **Thêm biến môi trường bí mật (Secrets)** — *KHÔNG ghi vào `wrangler.jsonc` vì repo public*:
   ```bash
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put GEMINI_MODEL
   ```
   *(Hoặc thêm trong Cloudflare Dashboard → Workers & Pages → Project → Settings → Variables and Secrets.)*
4. Gắn Custom Domain (ví dụ `ralk.rellia.org`) trong tab **Settings → Domains & Routes**.
5. **Khuyên dùng (Bảo mật cá nhân):** Vào **Cloudflare Zero Trust → Access → Applications** để khóa domain chỉ cho email của bạn đăng nhập bằng OTP.

---

## Lưu ý bảo mật khi để Repo Public
* File `.env.local` đã được chặn sẵn trong `.gitignore` — luôn chạy `git status` trước khi commit.
* Mọi secret (`DATABASE_URL`, `GEMINI_API_KEY`) chỉ được đọc ở server-side, không bao giờ gửi xuống trình duyệt.
