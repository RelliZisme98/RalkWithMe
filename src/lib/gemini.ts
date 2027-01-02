import { isGeminiConfigured } from "./db";
import { todayISO } from "./domain";
import type { DaySummary, Meal, SodiumLevel, UserProfile, Workout } from "./types";

export interface MealAnalysisResult {
  description: string;
  kcal_min: number;
  kcal_max: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  sodium_level: SodiumLevel;
  tags: string[];
  ai_notes: string;
  used_fallback: boolean;
}

export interface WorkoutAnalysisResult {
  title: string;
  detected_date: string | null;
  start_time: string | null;
  end_time: string | null;
  duration_min: number;
  distance_km: number | null;
  steps: number | null;
  heart_points: number | null;
  pace: string | null;
  kcal_min: number;
  kcal_max: number;
  ai_notes: string;
  used_fallback: boolean;
}

export interface InlineImageInput {
  base64: string;
  mimeType: string;
}

async function callGeminiJSON<T>(
  prompt: string,
  images?: InlineImageInput[]
): Promise<T | null> {
  if (!isGeminiConfigured()) return null;

  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  for (const img of images || []) {
    if (!img.base64) continue;
    const cleanBase64 = img.base64.includes(",") ? img.base64.split(",")[1] : img.base64;
    parts.push({
      inline_data: {
        mime_type: img.mimeType || "image/jpeg",
        data: cleanBase64,
      },
    });
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;

  return JSON.parse(text) as T;
}

function heuristicMealEstimate(description: string): MealAnalysisResult {
  const lower = description.toLowerCase();
  let min = 250;
  let max = 380;
  let protein = 12;
  let carbs = 35;
  let fat = 10;
  let sodium: SodiumLevel = "normal";
  const tags: string[] = [];

  if (lower.includes("0 calo") || lower.includes("không calo") || lower.includes("zero")) {
    return {
      description,
      kcal_min: 0,
      kcal_max: 5,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      sodium_level: "low",
      tags: ["nước ngọt 0 calo"],
      ai_notes: "Ước tính nhanh (chưa cấu hình GEMINI_API_KEY).",
      used_fallback: true,
    };
  }

  if (lower.includes("trứng luộc")) {
    min = 140; max = 160; protein = 12; carbs = 1; fat = 10; sodium = "low"; tags.push("giàu đạm");
  } else if (lower.includes("cơm") && (lower.includes("ba chỉ") || lower.includes("sườn"))) {
    min = 680; max = 920; protein = 28; carbs = 76; fat = 32; sodium = "high"; tags.push("nhiều dầu");
  } else if (lower.includes("cơm")) {
    min = 500; max = 700; protein = 24; carbs = 64; fat = 18; tags.push("tinh bột");
  } else if (lower.includes("bún") || lower.includes("phở") || lower.includes("miến")) {
    min = 480; max = 660; protein = 26; carbs = 60; fat = 14; sodium = "high"; tags.push("nước dùng", "natri cao");
  } else if (lower.includes("lẩu")) {
    min = 950; max = 1450; protein = 48; carbs = 50; fat = 56; sodium = "high"; tags.push("liên hoan", "lẩu", "natri cao");
  } else if (lower.includes("trà") || lower.includes("pepsi") || lower.includes("coca") || lower.includes("c2")) {
    min = 140; max = 260; protein = 1; carbs = 42; fat = 0; sodium = "low"; tags.push("đồ uống ngọt");
  } else if (lower.includes("bánh mì")) {
    min = 320; max = 480; protein = 14; carbs = 48; fat = 14; tags.push("tinh bột");
  }

  if (lower.includes("chiên") || lower.includes("rán") || lower.includes("quay")) {
    min += 120; max += 180; fat += 12; tags.push("chiên");
  }
  if (lower.includes("táo") || lower.includes("ổi") || lower.includes("bưởi") || lower.includes("dưa")) {
    min = Math.min(min, 120); max = Math.min(max, 220); sodium = "low"; tags.push("trái cây");
  }

  return {
    description,
    kcal_min: min,
    kcal_max: max,
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    sodium_level: sodium,
    tags: [...new Set(tags)],
    ai_notes: "Ước tính nhanh cục bộ. Hãy thêm GEMINI_API_KEY vào .env.local để AI phân tích ảnh & món ăn Việt Nam chính xác hơn.",
    used_fallback: true,
  };
}

export async function analyzeMealWithAI(
  description: string,
  imageBase64?: string | null,
  mimeType?: string | null,
  extraImages?: InlineImageInput[]
): Promise<MealAnalysisResult> {
  if (!isGeminiConfigured()) {
    return heuristicMealEstimate(description || "Món ăn từ ảnh");
  }

  const images: InlineImageInput[] = [];
  if (extraImages && extraImages.length > 0) {
    images.push(...extraImages);
  } else if (imageBase64 && mimeType) {
    images.push({ base64: imageBase64, mimeType });
  }

  const multiNote =
    images.length > 1
      ? `Người dùng gửi ${images.length} ảnh cho CÙNG 1 bữa ăn — hãy cộng gộp năng lượng của tất cả các món xuất hiện trong các ảnh (tránh đếm trùng nếu 2 ảnh chụp cùng 1 món từ góc khác).`
      : "";

  const prompt = `Bạn là chuyên gia dinh dưỡng người Việt Nam hỗ trợ người dùng giảm cân từ 70kg về 65kg.
Hãy ước tính calo theo khoảng thực tế (kcal_min - kcal_max, không quá rộng) cho bữa ăn sau (kèm ảnh nếu có).
${multiNote}
Mô tả người dùng: "${description || "(Không có mô tả text, hãy tự nhận diện từ ảnh)"}"

Trả về DUY NHẤT JSON đúng cấu trúc:
{
  "description": "Tên/mô tả món ăn gọn gàng bằng tiếng Việt",
  "kcal_min": number,
  "kcal_max": number,
  "protein_g": number,
  "carbs_g": number,
  "fat_g": number,
  "sodium_level": "low" | "normal" | "high",
  "tags": ["mảng 1-4 thẻ ngắn tiếng Việt như: chiên, xào, nước dùng, giàu đạm, đồ uống ngọt, trái cây, liên hoan, natri cao, tinh bột"],
  "ai_notes": "1 câu nhận xét ngắn gọn, thực tế về dầu ẩn / đạm / natri"
}`;

  const parsed = await callGeminiJSON<Omit<MealAnalysisResult, "used_fallback">>(
    prompt,
    images
  );
  if (!parsed) return heuristicMealEstimate(description);

  return {
    description: parsed.description || description,
    kcal_min: Math.max(0, Math.round(Number(parsed.kcal_min) || 0)),
    kcal_max: Math.max(Math.round(Number(parsed.kcal_min) || 0), Math.round(Number(parsed.kcal_max) || 0)),
    protein_g: Math.max(0, Number(parsed.protein_g) || 0),
    carbs_g: Math.max(0, Number(parsed.carbs_g) || 0),
    fat_g: Math.max(0, Number(parsed.fat_g) || 0),
    sodium_level: (["low", "normal", "high"].includes(parsed.sodium_level)
      ? parsed.sodium_level
      : "normal") as SodiumLevel,
    tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5).map(String) : [],
    ai_notes: parsed.ai_notes || "",
    used_fallback: false,
  };
}

export async function generateDailySummaryWithAI(
  date: string,
  profile: UserProfile,
  summary: DaySummary,
  meals: Meal[],
  workouts: Workout[]
): Promise<string> {
  if (!isGeminiConfigured()) {
    const status =
      summary.deficit_avg >= 300
        ? `Thâm hụt tốt (~+${summary.deficit_avg} kcal).`
        : summary.deficit_avg >= 0
          ? `Quanh hòa vốn đến thâm hụt nhẹ (~+${summary.deficit_avg} kcal).`
          : `Dư nhẹ (~${summary.deficit_avg} kcal), ngày mai cân bằng lại là ổn.`;
    const workoutPart =
      summary.workout_count > 0
        ? ` Hoàn thành ${summary.total_duration_min} phút tập (${summary.out_kcal_avg} kcal).`
        : " Hôm nay chưa ghi nhận buổi tập.";
    return `${status}${workoutPart} (Hãy cấu hình GEMINI_API_KEY để nhận nhận xét PT chi tiết hơn.)`;
  }

  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const mealLines = meals
    .map((m) => `- [${m.meal_type}] ${m.description}: ${m.kcal_min}–${m.kcal_max} kcal (natri: ${m.sodium_level})`)
    .join("\n");
  const workoutLines = workouts
    .map(
      (w) =>
        `- ${w.title}: ${w.duration_min}p, ${w.distance_km ? `${w.distance_km}km, ` : ""}${w.steps ? `${w.steps} bước, ` : ""}${w.kcal_min}–${w.kcal_max} kcal`
    )
    .join("\n");

  const prompt = `Bạn là PT cá nhân thân thiện, thực tế, nói tiếng Việt ngắn gọn (tối đa 3–4 câu, không markdown rườm rà).
Hãy chốt sổ và nhận xét ngày ${date} cho người dùng mục tiêu giảm từ ${profile.start_weight_kg}kg về ${profile.target_weight_kg}kg (hiện ${profile.current_weight_kg}kg, BMR ~${profile.bmr_kcal} kcal).

Trạng thái sức khỏe: ${summary.health_status}
Tổng nạp: ${summary.in_kcal_min}–${summary.in_kcal_max} kcal (TB ${summary.in_kcal_avg})
Tổng tiêu hao tập luyện: ${summary.out_kcal_avg} kcal | TDEE ước tính: ${summary.est_tdee_avg} kcal
Thâm hụt ước tính (TB): ${summary.deficit_avg} kcal

Bữa ăn:
${mealLines || "(Chưa ghi nhận bữa ăn)"}

Tập luyện:
${workoutLines || "(Chưa ghi nhận buổi tập)"}

Hãy nêu: (1) Đánh giá tổng thể thâm hụt hôm nay, (2) 1 điểm sáng, (3) 1 gợi ý nhỏ thiết thực cho ngày mai (nếu đang đau đầu/ốm thì ưu tiên hồi phục, nếu nhiều natri/chiên thì nhắc giữ nước nhẹ).`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 160)}`);
  }

  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return (text || "").trim() || `Chốt sổ ngày ${date}: nạp TB ~${summary.in_kcal_avg} kcal, thâm hụt ~${summary.deficit_avg} kcal.`;
}

export async function tweakMealWithAI(
  meal: Meal,
  instruction: string
): Promise<MealAnalysisResult> {
  if (!isGeminiConfigured()) {
    return heuristicMealEstimate(`${meal.description} (${instruction})`);
  }

  const prompt = `Bạn là chuyên gia dinh dưỡng người Việt Nam.
Người dùng muốn chỉnh sửa 1 bữa ăn đã ghi nhận bằng câu lệnh tự nhiên.

Bữa ăn hiện tại:
- Mô tả: "${meal.description}"
- Calo hiện tại: ${meal.kcal_min}–${meal.kcal_max} kcal
- Macro hiện tại: P ${meal.protein_g}g, C ${meal.carbs_g}g, F ${meal.fat_g}g
- Mức natri: ${meal.sodium_level}
- Tags: ${(meal.tags || []).join(", ")}

Yêu cầu chỉnh sửa: "${instruction}"

Hãy cập nhật lại mô tả và ước tính lại calo/macro/natri/tags cho khớp.
Trả về DUY NHẤT JSON đúng cấu trúc:
{
  "description": "Mô tả món ăn đã cập nhật gọn gàng tiếng Việt",
  "kcal_min": number,
  "kcal_max": number,
  "protein_g": number,
  "carbs_g": number,
  "fat_g": number,
  "sodium_level": "low" | "normal" | "high",
  "tags": ["mảng 1-4 thẻ ngắn"],
  "ai_notes": "1 câu giải thích ngắn điều chỉnh (vd: Bỏ quẩy & hành phi giảm ~100 kcal)"
}`;

  const parsed = await callGeminiJSON<Omit<MealAnalysisResult, "used_fallback">>(prompt);
  if (!parsed) return heuristicMealEstimate(`${meal.description} (${instruction})`);

  return {
    description: parsed.description || `${meal.description} (${instruction})`,
    kcal_min: Math.max(0, Math.round(Number(parsed.kcal_min) || 0)),
    kcal_max: Math.max(Math.round(Number(parsed.kcal_min) || 0), Math.round(Number(parsed.kcal_max) || 0)),
    protein_g: Math.max(0, Number(parsed.protein_g) || 0),
    carbs_g: Math.max(0, Number(parsed.carbs_g) || 0),
    fat_g: Math.max(0, Number(parsed.fat_g) || 0),
    sodium_level: (["low", "normal", "high"].includes(parsed.sodium_level)
      ? parsed.sodium_level
      : "normal") as SodiumLevel,
    tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 5).map(String) : meal.tags || [],
    ai_notes: parsed.ai_notes || "",
    used_fallback: false,
  };
}

export async function analyzeWorkoutImageWithAI(
  imageBase64: string,
  mimeType: string,
  note?: string,
  extraImages?: InlineImageInput[]
): Promise<WorkoutAnalysisResult> {
  if (!isGeminiConfigured()) {
    return {
      title: note || "Buổi tập Google Fit (nhập tay bổ sung)",
      detected_date: null,
      start_time: null,
      end_time: null,
      duration_min: 60,
      distance_km: null,
      steps: null,
      heart_points: null,
      pace: null,
      kcal_min: 280,
      kcal_max: 360,
      ai_notes:
        "Chưa cấu hình GEMINI_API_KEY trong .env.local nên chưa tự đọc OCR ảnh Google Fit được. Bạn có thể chỉnh lại số liệu bên dưới trước khi lưu.",
      used_fallback: true,
    };
  }

  const images: InlineImageInput[] = [];
  if (extraImages && extraImages.length > 0) {
    images.push(...extraImages);
  } else if (imageBase64 && mimeType) {
    images.push({ base64: imageBase64, mimeType });
  }

  const vnToday = todayISO();
  const multiNote =
    images.length > 1
      ? `Người dùng gửi ${images.length} ảnh Google Fit cùng lúc. Hãy ĐỌC TẤT CẢ ${images.length} ảnh:
- Nếu 1 ảnh là buổi tập chi tiết (ví dụ đi bộ/chạy nhẹ chiều) và 1 ảnh là TỔNG KẾT CẢ NGÀY:
  + Giữ \`kcal_min\`/\`kcal_max\` là lượng calo CỦA BUỔI TẬP (KHÔNG lấy calo tổng cả ngày có cả BMR ~1.700-2.000 kcal vì app sẽ tự cộng BMR/TDEE nền riêng).
  + Lấy \`steps\` và \`distance_km\` và \`heart_points\` ưu tiên từ ảnh TỔNG KẾT CẢ NGÀY (vì con số lớn hơn, phản ánh đúng vận động cả ngày).
  + Giữ \`start_time\`, \`end_time\`, \`pace\`, \`duration_min\` từ ảnh buổi tập (hoặc tổng phút vận động nếu hợp lý).
- Trong \`ai_notes\`, BẮT BUỘC tóm tắt ngắn số liệu đọc được từ CẢ ${images.length} ảnh để người dùng biết AI đã đọc đủ.`
      : "";
  const prompt = `Bạn là trợ lý đọc ảnh chụp màn hình ứng dụng Google Fit / Strava / Apple Fitness.
Ngày hiện tại theo múi giờ Việt Nam (UTC+7) là: ${vnToday}.
${multiNote}
Hãy bóc tách chính xác các chỉ số xuất hiện trong ảnh (đặc biệt chú ý NGÀY ghi trên ảnh để phát hiện nếu người dùng gửi nhầm ảnh ngày hôm trước; nếu ảnh chỉ ghi ngày/tháng không ghi năm thì suy luận năm hợp lý theo mốc ${vnToday}).
Ghi chú thêm của người dùng: "${note || ""}"

Trả về DUY NHẤT JSON đúng cấu trúc:
{
  "title": "Tên buổi tập tiếng Việt ngắn gọn, ví dụ: Chạy nhẹ / đi bộ chiều (Google Fit)",
  "detected_date": "YYYY-MM-DD hoặc null nếu không thấy rõ ngày/tháng",
  "start_time": "HH:mm hoặc null",
  "end_time": "HH:mm hoặc null",
  "duration_min": number (số phút),
  "distance_km": number hoặc null,
  "steps": number hoặc null,
  "heart_points": number hoặc null,
  "pace": "ví dụ 11:40/km hoặc null",
  "kcal_min": number (lấy đúng calo app ghi nhận nếu có),
  "kcal_max": number (bằng kcal_min nếu app ghi 1 con số cố định),
  "ai_notes": "1 câu nhận xét ngắn về buổi tập"
}`;

  const parsed = await callGeminiJSON<Omit<WorkoutAnalysisResult, "used_fallback">>(
    prompt,
    images
  );
  if (!parsed) {
    throw new Error("Không đọc được dữ liệu từ ảnh.");
  }

  return {
    title: parsed.title || "Buổi tập Google Fit",
    detected_date: parsed.detected_date || null,
    start_time: parsed.start_time || null,
    end_time: parsed.end_time || null,
    duration_min: Math.max(0, Math.round(Number(parsed.duration_min) || 0)),
    distance_km: parsed.distance_km !== null && parsed.distance_km !== undefined ? Number(parsed.distance_km) : null,
    steps: parsed.steps !== null && parsed.steps !== undefined ? Math.round(Number(parsed.steps)) : null,
    heart_points:
      parsed.heart_points !== null && parsed.heart_points !== undefined
        ? Math.round(Number(parsed.heart_points))
        : null,
    pace: parsed.pace || null,
    kcal_min: Math.max(0, Math.round(Number(parsed.kcal_min) || 0)),
    kcal_max: Math.max(Math.round(Number(parsed.kcal_min) || 0), Math.round(Number(parsed.kcal_max) || 0)),
    ai_notes: parsed.ai_notes || "",
    used_fallback: false,
  };
}
