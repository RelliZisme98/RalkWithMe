import type {
  DailyCheckin,
  DaySummary,
  Meal,
  MealType,
  PresetItem,
  UserProfile,
  Workout,
  HealthStatus,
} from "./types";

export const DEFAULT_PROFILE: UserProfile = {
  id: 1,
  display_name: "Bạn",
  start_weight_kg: 76.0,
  current_weight_kg: 70.0,
  target_weight_kg: 65.0,
  height_cm: 172.0,
  bmr_kcal: 1670,
  tdee_base_kcal: 2150,
  daily_target_min: 1950,
  daily_target_max: 2100,
};

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: "Bữa sáng",
  lunch: "Bữa trưa",
  afternoon: "Bữa chiều",
  dinner: "Bữa tối",
  snack: "Bữa phụ / sau tối",
};

export const HEALTH_STATUS_LABELS: Record<HealthStatus, { label: string; emoji: string; color: string }> = {
  normal: { label: "Bình thường", emoji: "😊", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  tired: { label: "Hơi mệt", emoji: "😮‍💨", color: "bg-amber-50 text-amber-700 border-amber-200" },
  headache: { label: "Đau đầu", emoji: "🤕", color: "bg-orange-50 text-orange-700 border-orange-200" },
  sick: { label: "Đang ốm", emoji: "🤒", color: "bg-rose-50 text-rose-700 border-rose-200" },
};

export function todayISO(): string {
  const now = new Date();
  // Format in Asia/Ho_Chi_Minh timezone (UTC+7)
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

export function getSuggestedMealType(): MealType {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    hour12: false,
  }).format(new Date());
  const hour = Number(hourStr);
  if (hour >= 5 && hour < 10) return "breakfast";
  if (hour >= 10 && hour < 14) return "lunch";
  if (hour >= 14 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "dinner";
  return "snack";
}

export function formatDateVN(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return "";
  const [, m, d] = isoDate.split("-");
  return `${d}/${m}`;
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  return Math.round(n).toLocaleString("vi-VN");
}

export function computeDaySummary(
  date: string,
  profile: UserProfile,
  checkin: DailyCheckin,
  meals: Meal[],
  workouts: Workout[]
): DaySummary {
  const inMin = meals.reduce((s, m) => s + Number(m.kcal_min || 0), 0);
  const inMax = meals.reduce((s, m) => s + Number(m.kcal_max || 0), 0);
  const inAvg = meals.reduce((s, m) => s + Number(m.kcal_avg ?? (m.kcal_min + m.kcal_max) / 2), 0);
  const protein = meals.reduce((s, m) => s + Number(m.protein_g || 0), 0);
  const carbs = meals.reduce((s, m) => s + Number(m.carbs_g || 0), 0);
  const fat = meals.reduce((s, m) => s + Number(m.fat_g || 0), 0);
  const highSodiumMeals = meals.filter((m) => m.sodium_level === "high").length;

  const outMin = workouts.reduce((s, w) => s + Number(w.kcal_min || 0), 0);
  const outMax = workouts.reduce((s, w) => s + Number(w.kcal_max || 0), 0);
  const outAvg = workouts.reduce((s, w) => s + Number(w.kcal_avg ?? (w.kcal_min + w.kcal_max) / 2), 0);
  const totalSteps = workouts.reduce((s, w) => s + Number(w.steps || 0), 0);
  const totalDistance = Number(
    workouts.reduce((s, w) => s + Number(w.distance_km || 0), 0).toFixed(2)
  );
  const totalDuration = workouts.reduce((s, w) => s + Number(w.duration_min || 0), 0);
  const totalHeartPoints = workouts.reduce((s, w) => s + Number(w.heart_points || 0), 0);

  const tdeeBase = Number(profile.tdee_base_kcal || 2150);
  const estTdeeMin = tdeeBase + outMin;
  const estTdeeMax = tdeeBase + outMax;
  const estTdeeAvg = tdeeBase + outAvg;

  const deficitMin = estTdeeMin - inMax;
  const deficitMax = estTdeeMax - inMin;
  const deficitAvg = estTdeeAvg - inAvg;

  return {
    log_date: date,
    health_status: checkin.health_status,
    water_ml: checkin.water_ml,
    sleep_hours: checkin.sleep_hours,
    weight_kg: checkin.weight_kg,
    waist_cm: checkin.waist_cm,
    notes: checkin.notes,
    ai_summary: checkin.ai_summary,
    in_kcal_min: inMin,
    in_kcal_max: inMax,
    in_kcal_avg: Math.round(inAvg),
    protein_g: Math.round(protein * 10) / 10,
    carbs_g: Math.round(carbs * 10) / 10,
    fat_g: Math.round(fat * 10) / 10,
    high_sodium_meals: highSodiumMeals,
    out_kcal_min: outMin,
    out_kcal_max: outMax,
    out_kcal_avg: Math.round(outAvg),
    est_tdee_min: estTdeeMin,
    est_tdee_max: estTdeeMax,
    est_tdee_avg: Math.round(estTdeeAvg),
    deficit_min: deficitMin,
    deficit_max: deficitMax,
    deficit_avg: Math.round(deficitAvg),
    total_steps: totalSteps,
    total_distance_km: totalDistance,
    total_duration_min: totalDuration,
    total_heart_points: totalHeartPoints,
    meal_count: meals.length,
    workout_count: workouts.length,
  };
}

export function computeAlerts(
  summary: DaySummary,
  profile: UserProfile,
  meals: Meal[]
): { level: "info" | "warning" | "success"; title: string; message: string }[] {
  const alerts: { level: "info" | "warning" | "success"; title: string; message: string }[] = [];

  if (summary.health_status === "headache" || summary.health_status === "sick") {
    alerts.push({
      level: "warning",
      title: "Ưu tiên hồi phục hôm nay",
      message:
        "Bạn đang ghi nhận đau đầu/ốm. Nên giảm tải đi bộ nhẹ 30–45p hoặc nghỉ Emi Wong để cơ thể hồi phục nhanh hơn.",
    });
  }

  if (summary.high_sodium_meals >= 2) {
    alerts.push({
      level: "info",
      title: "Lưu ý giữ nước (Natri cao)",
      message: `Hôm nay có ${summary.high_sodium_meals} bữa natri cao. Cân nặng hoặc vòng bụng sáng mai có thể nhỉnh nhẹ do tích nước tạm thời, không phải tăng mỡ.`,
    });
  }

  if (summary.meal_count > 0 && summary.in_kcal_avg > 0 && summary.in_kcal_avg < profile.bmr_kcal - 150) {
    const hasLunch = meals.some((m) => m.meal_type === "lunch");
    alerts.push({
      level: "warning",
      title: "Tổng nạp đang thấp dưới BMR",
      message: hasLunch
        ? `Hiện tại trung bình ~${formatNumber(summary.in_kcal_avg)} kcal (thấp hơn BMR ${formatNumber(profile.bmr_kcal)} kcal). Đừng ép calo quá thấp.`
        : "Chưa thấy bữa trưa được ghi nhận — nếu bạn có ăn trưa rồi, hãy bổ sung để tính thâm hụt chính xác nhé.",
    });
  }

  if (summary.deficit_avg >= 400 && summary.deficit_avg <= 850 && summary.meal_count >= 2) {
    alerts.push({
      level: "success",
      title: "Nhịp thâm hụt đẹp",
      message: `Thâm hụt trung bình ~${formatNumber(summary.deficit_avg)} kcal — nằm đúng vùng giảm mỡ bền vững hướng tới mục tiêu ${profile.target_weight_kg} kg.`,
    });
  }

  return alerts;
}

export function computeTagStats(meals: Meal[]): { tag: string; count: number; total_kcal: number }[] {
  const map = new Map<string, { count: number; total_kcal: number }>();
  for (const m of meals) {
    for (const raw of m.tags || []) {
      const tag = raw.trim().toLowerCase();
      if (!tag) continue;
      const prev = map.get(tag) || { count: 0, total_kcal: 0 };
      prev.count += 1;
      prev.total_kcal += Math.round((m.kcal_min + m.kcal_max) / 2);
      map.set(tag, prev);
    }
  }
  return Array.from(map.entries())
    .map(([tag, val]) => ({ tag, ...val }))
    .sort((a, b) => b.total_kcal - a.total_kcal)
    .slice(0, 8);
}

export function createDemoSeed(): {
  profile: UserProfile;
  checkins: DailyCheckin[];
  meals: Meal[];
  workouts: Workout[];
  presets: PresetItem[];
} {
  const checkins: DailyCheckin[] = [
    { log_date: "2026-12-23", health_status: "normal", water_ml: 2000, sleep_hours: 7.0, weight_kg: 70.4, waist_cm: null, notes: "Trời lạnh nên tập Emi Wong trong nhà thay vì chạy ngoài trời.", ai_summary: "Thích ứng thời tiết tốt: 60p Emi Wong + 20p bụng đứng. Nạp quanh 1.630–2.170 kcal, thâm hụt ổn định." },
    { log_date: "2026-12-24", health_status: "normal", water_ml: 1800, sleep_hours: 6.5, weight_kg: 70.3, waist_cm: null, notes: "Noel, có uống trà thạch đào Highlands size M.", ai_summary: "Ngày lễ quanh mức hòa vốn đến dư nhẹ. Điểm sáng là vẫn hoàn thành 76p đi bộ/chạy nhẹ + 30p Emi Wong." },
    { log_date: "2026-12-25", health_status: "normal", water_ml: 2000, sleep_hours: 7.0, weight_kg: 70.5, waist_cm: null, notes: "Sau tối hơi lười nên bỏ Emi Wong.", ai_summary: "Đi bộ 7,03 km (89 điểm nhịp tim) gánh tốt bữa trưa Lotteria. Nghỉ Emi Wong hợp lý." },
    { log_date: "2026-12-26", health_status: "normal", water_ml: 2100, sleep_hours: 7.5, weight_kg: 70.2, waist_cm: null, notes: "Phá kỷ lục đi bộ/chạy nhẹ hơn 8,11 km.", ai_summary: "Vận động cực cháy: 92p, 10.982 bước + 30p Emi Wong. Thâm hụt trung bình ~650–750 kcal." },
    { log_date: "2026-12-27", health_status: "normal", water_ml: 2200, sleep_hours: 7.5, weight_kg: 70.1, waist_cm: null, notes: "Đi Big C + chạy nhẹ/đi bộ chiều. Tổng tuần 631/150 điểm nhịp tim.", ai_summary: "Tổng cộng 16.343 bước trong ngày, giữ nhịp cực đều dù cuối tuần." },
    { log_date: "2026-12-28", health_status: "headache", water_ml: 1900, sleep_hours: 6.0, weight_kg: 70.2, waist_cm: null, notes: "Ốm và đau đầu nhưng vẫn cố đi bộ 62p + 30p Emi Wong.", ai_summary: "Cảnh báo: khi đau đầu/ốm nên ưu tiên hồi phục, không nên ép tập Emi Wong." },
    { log_date: "2026-12-29", health_status: "headache", water_ml: 2000, sleep_hours: 6.5, weight_kg: 70.0, waist_cm: null, notes: "Vẫn hơi đau đầu nhẹ, bỏ Emi Wong sau tối.", ai_summary: "Quyết định đúng khi nghỉ Emi Wong. Bữa sáng 2 trứng luộc rất gọn, bổ sung thêm trưa bê xào nên an toàn trên BMR." },
    { log_date: "2026-12-30", health_status: "tired", water_ml: 2100, sleep_hours: 7.0, weight_kg: 70.1, waist_cm: null, notes: "Đỡ đau đầu. Trưa liên hoan công ty ở Bánh canh ghẹ 69.", ai_summary: "Hòa vốn đến thâm hụt nhẹ — rất ổn cho ngày liên hoan. Tối chọn topping luộc thông minh." },
    { log_date: "2026-12-31", health_status: "normal", water_ml: 1900, sleep_hours: 6.0, weight_kg: 70.3, waist_cm: null, notes: "Giao thừa, đi chơi về muộn nên không tập Emi Wong.", ai_summary: "Tổng 16.418 bước gánh lại bữa tối Indomie + trà dứa size L. Quanh hòa vốn." },
    { log_date: "2027-01-01", health_status: "normal", water_ml: 2000, sleep_hours: 7.0, weight_kg: 70.4, waist_cm: null, notes: "Mùng 1 liên hoan lẩu riêu sa tế nhà ngoại.", ai_summary: "Vận động chiều 96p / 7,98 km + 30p Emi Wong giúp ngày mùng 1 vẫn thâm hụt nhẹ." },
  ];

  const m = (
    id: string,
    log_date: string,
    meal_type: MealType,
    description: string,
    kcal_min: number,
    kcal_max: number,
    protein_g: number,
    carbs_g: number,
    fat_g: number,
    sodium_level: "low" | "normal" | "high",
    tags: string[],
    ai_notes?: string
  ): Meal => ({
    id,
    log_date,
    meal_type,
    description,
    kcal_min,
    kcal_max,
    kcal_avg: Math.round((kcal_min + kcal_max) / 2),
    protein_g,
    carbs_g,
    fat_g,
    sodium_level,
    tags,
    ai_notes: ai_notes || null,
  });

  const meals: Meal[] = [
    m("m1", "2026-12-23", "breakfast", "1 góc bánh chưng rán (không nhân, không thịt)", 210, 300, 4, 34, 10, "normal", ["chiên", "tinh bột"], "Nếp rán hút dầu khá mạnh dù không có thịt."),
    m("m2", "2026-12-23", "lunch", "Cơm + thịt bê xào hành tây sả + Pepsi chanh 0 calo 390ml", 550, 770, 28, 65, 20, "normal", ["xào", "nước ngọt 0 calo"], "Pepsi 0 calo giúp tiết kiệm ~150 kcal."),
    m("m3", "2026-12-23", "dinner", "1 bát bún ngan măng + gan + 2-3 miếng giò sống + 1 mọc", 550, 700, 32, 62, 18, "high", ["nước dùng", "natri cao"]),
    m("m4", "2026-12-23", "snack", "1 quả dừa tươi", 180, 240, 2, 24, 9, "low", ["trái cây"]),
    m("m5", "2026-12-24", "breakfast", "1 bánh mì sandwich sữa", 260, 340, 8, 42, 9, "normal", ["bánh ngọt"]),
    m("m6", "2026-12-24", "lunch", "Cơm + ba chỉ xào chua ngọt hành phi + khoai tây chiên", 720, 960, 26, 82, 34, "high", ["chiên", "nhiều dầu", "sốt ngọt"]),
    m("m7", "2026-12-24", "afternoon", "Fuze Tea chanh dây hạt chia 450ml + Trà thạch đào Highlands size M", 500, 680, 3, 118, 2, "low", ["đồ uống ngọt", "lễ"]),
    m("m8", "2026-12-24", "dinner", "1,5 bát cơm + heo sữa quay phần vai + ít ba chỉ chua ngọt thừa + măng", 520, 695, 34, 62, 24, "high", ["quay", "natri cao"]),
    m("m9", "2026-12-25", "breakfast", "1 cốc cháo trai lớn (không quẩy, không hành phi)", 200, 290, 12, 38, 4, "normal", ["nhẹ bụng"], "Bỏ quẩy/hành phi giảm được ~100 kcal."),
    m("m10", "2026-12-25", "lunch", "Mì Ý + 1 phần cánh gà rán Lotteria + Pepsi cỡ bé", 760, 1050, 30, 88, 36, "high", ["chiên", "đồ uống ngọt", "fastfood"]),
    m("m11", "2026-12-25", "dinner", "Cơm + cá chiên tẩm bột Aji-Quick + trà tắc lớn + 1/3 cốc nước dừa + 1 táo", 760, 1070, 26, 98, 28, "normal", ["chiên", "đồ uống ngọt"]),
    m("m12", "2026-12-26", "lunch", "1 suất cơm tấm sườn bì chả trứng + canh chua", 850, 1150, 42, 96, 36, "high", ["nhiều dầu", "natri cao"]),
    m("m13", "2026-12-26", "afternoon", "2 bánh gà + Coca 250ml", 470, 630, 16, 62, 20, "high", ["chiên", "đồ uống ngọt"]),
    m("m14", "2026-12-26", "dinner", "Phở xào bò + hành tây + hành khô + nước chanh", 490, 650, 28, 60, 18, "high", ["xào"]),
    m("m15", "2026-12-27", "lunch", "Bún cá + giò tai + đậu", 450, 600, 26, 54, 15, "high", ["nước dùng"]),
    m("m16", "2026-12-27", "afternoon", "1 kem ốc quế vani + 1 bim bim Marine Boy Gà bơ tỏi 35g", 350, 450, 6, 52, 16, "normal", ["ăn vặt", "đồ ngọt"]),
    m("m17", "2026-12-27", "dinner", "1 bát cơm + 1,5 con chim bồ câu rán", 550, 770, 34, 42, 28, "normal", ["chiên"]),
    m("m18", "2026-12-27", "snack", "2 quả hồng xiêm", 190, 270, 2, 50, 2, "low", ["trái cây"]),
    m("m19", "2026-12-28", "breakfast", "1 bánh bun custard matcha", 300, 410, 7, 46, 13, "normal", ["bánh ngọt"]),
    m("m20", "2026-12-28", "lunch", "Cơm + ba chỉ sốt chua ngọt + dưa chuột + rong biển 4g + trà bí đao ít đường 310ml", 610, 830, 22, 68, 28, "normal", ["sốt ngọt"]),
    m("m21", "2026-12-28", "dinner", "1 bát cơm + ba chỉ sốt chua ngọt + 1 trứng ốp + rong biển 4g + thạch dừa 450g", 640, 900, 26, 74, 29, "normal", ["sốt ngọt", "chiên"]),
    m("m22", "2026-12-28", "snack", "Hoa quả (hồng xiêm, táo, đu đủ)", 120, 170, 1, 32, 0, "low", ["trái cây"]),
    m("m23", "2026-12-29", "breakfast", "2 quả trứng luộc chấm gia vị Hảo Hảo + 1 hộp Ovaltine 180ml", 250, 310, 15, 22, 12, "normal", ["giàu đạm"]),
    m("m24", "2026-12-29", "lunch", "Cơm + thịt bê xào hành tây", 520, 720, 28, 60, 18, "normal", ["xào"]),
    m("m25", "2026-12-29", "dinner", "1,5 bát cơm + 3 cánh gà chiên bột Aji-Quick + bột chiên giòn phô mai", 960, 1335, 36, 98, 46, "high", ["chiên", "nhiều dầu"]),
    m("m26", "2026-12-29", "snack", "Ít hoa quả (đu đủ, táo, hồng xiêm)", 110, 155, 1, 29, 0, "low", ["trái cây"]),
    m("m27", "2026-12-30", "breakfast", "2 bánh bao hấp trứng cút Mỹ Hương", 380, 480, 14, 58, 13, "normal", ["tinh bột"]),
    m("m28", "2026-12-30", "lunch", "Liên hoan Bánh canh ghẹ 69 (1 bát vừa + mực/tôm chiên + ngao hấp + mía ngô)", 860, 1220, 32, 108, 28, "high", ["liên hoan", "chiên", "đồ uống ngọt"]),
    m("m29", "2026-12-30", "afternoon", "1 chai C2 táo 355ml", 120, 140, 0, 32, 0, "low", ["đồ uống ngọt"]),
    m("m30", "2026-12-30", "dinner", "1 bát miến trộn vừa (măng, ngan, 4 chả cá luộc, 2 đậu hũ phô mai luộc, 1 mandu)", 530, 710, 32, 66, 18, "high", ["luộc", "natri cao"]),
    m("m31", "2026-12-30", "snack", "2 quả táo + ổi", 230, 320, 2, 60, 0, "low", ["trái cây"]),
    m("m32", "2026-12-31", "breakfast", "Bánh mì xúc xích trứng pate + 1 hộp Ovaltine", 530, 680, 20, 58, 25, "high", ["tinh bột", "chế biến sẵn"]),
    m("m33", "2026-12-31", "lunch", "Mì vằn thắn trộn + trà dứa thạch konjac size L ToCoToCo", 830, 1090, 28, 124, 24, "high", ["đồ uống ngọt", "natri cao"]),
    m("m34", "2026-12-31", "dinner", "1,75 gói Indomie + 3 giò sống + 3 mọc + 3 chả cá + 2 đậu hũ phô mai + 1 mandu luộc", 880, 1190, 34, 102, 38, "high", ["mì gói", "natri cao", "lễ"]),
    m("m35", "2027-01-01", "lunch", "Lẩu riêu sa tế (nhiều rau, bò Mỹ, cá lăng, xúc xích, đậu hũ phô mai, đậu, váng đậu, bò xào)", 1120, 1600, 56, 48, 72, "high", ["liên hoan", "lẩu", "natri cao"], "Điểm sáng: chọn nhiều rau và cá lăng."),
    m("m36", "2027-01-01", "afternoon", "1 bát cháo sườn", 320, 440, 14, 48, 12, "normal", ["tinh bột"]),
    m("m37", "2027-01-01", "dinner", "1 bánh chuối chiên + 1 quẩy chiên chấm mắm", 340, 480, 6, 48, 20, "normal", ["chiên"]),
    m("m38", "2027-01-01", "snack", "Hoa quả (táo, bưởi, ổi)", 220, 310, 2, 56, 0, "low", ["trái cây"]),
  ];

  const workouts: Workout[] = [
    { id: "w1", log_date: "2026-12-23", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 1 Hour Walking Workout", video_url: "https://www.youtube.com/watch?v=VWDnBWyKZ1Y", duration_min: 60, kcal_min: 280, kcal_max: 420, kcal_avg: 350 },
    { id: "w2", log_date: "2026-12-23", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 20 Min Standing Abs", video_url: "https://www.youtube.com/watch?v=_rp6OqtbVR0", duration_min: 20, kcal_min: 90, kcal_max: 140, kcal_avg: 115 },
    { id: "w3", log_date: "2026-12-24", workout_type: "walk_run", source: "google_fit_img", title: "Chạy nhẹ / đi bộ chiều (Google Fit)", start_time: "17:48", end_time: "19:08", duration_min: 76, distance_km: 6.51, steps: 9096, heart_points: 77, pace: "11:40/km", kcal_min: 365, kcal_max: 365, kcal_avg: 365 },
    { id: "w4", log_date: "2026-12-24", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 30 Min Walking Cardio", video_url: "https://www.youtube.com/watch?v=ow3hpYJqYEI", duration_min: 30, kcal_min: 150, kcal_max: 230, kcal_avg: 190 },
    { id: "w5", log_date: "2026-12-25", workout_type: "walk_run", source: "google_fit_img", title: "Đi bộ chiều (Google Fit)", start_time: "17:44", end_time: "19:07", duration_min: 83, distance_km: 7.03, steps: 9634, heart_points: 89, pace: "11:50/km", kcal_min: 386, kcal_max: 386, kcal_avg: 386 },
    { id: "w6", log_date: "2026-12-26", workout_type: "walk_run", source: "google_fit_img", title: "Chạy nhẹ + đi bộ chiều (Google Fit)", start_time: "17:18", end_time: "18:50", duration_min: 92, distance_km: 8.11, steps: 10982, heart_points: 104, pace: "11:25/km", kcal_min: 431, kcal_max: 431, kcal_avg: 431 },
    { id: "w7", log_date: "2026-12-26", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 30 Min Cardio", duration_min: 30, kcal_min: 150, kcal_max: 230, kcal_avg: 190 },
    { id: "w8", log_date: "2026-12-27", workout_type: "walk_run", source: "google_fit_img", title: "Đi bộ buổi chiều (Google Fit)", start_time: "17:42", end_time: "19:06", duration_min: 82, distance_km: 7.16, steps: 9700, heart_points: 91, pace: "11:45/km", kcal_min: 406, kcal_max: 406, kcal_avg: 406 },
    { id: "w9", log_date: "2026-12-27", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 30 Min Cardio", duration_min: 30, kcal_min: 150, kcal_max: 230, kcal_avg: 190 },
    { id: "w10", log_date: "2026-12-28", workout_type: "walk_run", source: "google_fit_img", title: "Đi bộ chiều (Google Fit)", start_time: "17:49", end_time: "18:51", duration_min: 62, distance_km: 5.01, steps: 6961, heart_points: 61, pace: "12:10/km", kcal_min: 291, kcal_max: 291, kcal_avg: 291 },
    { id: "w11", log_date: "2026-12-28", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 30 Min Cardio", duration_min: 30, kcal_min: 140, kcal_max: 210, kcal_avg: 175 },
    { id: "w12", log_date: "2026-12-29", workout_type: "walk_run", source: "google_fit_img", title: "Đi bộ chiều (Google Fit)", start_time: "17:49", end_time: "19:01", duration_min: 71, distance_km: 5.65, steps: 7859, heart_points: 61, pace: "12:40/km", kcal_min: 334, kcal_max: 334, kcal_avg: 334 },
    { id: "w13", log_date: "2026-12-30", workout_type: "walk_run", source: "google_fit_img", title: "Đi bộ / chạy nhẹ chiều (Google Fit)", start_time: "17:53", end_time: "19:00", duration_min: 66, distance_km: 5.37, steps: 7469, heart_points: 66, pace: "12:35/km", kcal_min: 314, kcal_max: 314, kcal_avg: 314 },
    { id: "w14", log_date: "2026-12-30", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 30 Min Cardio", duration_min: 30, kcal_min: 150, kcal_max: 230, kcal_avg: 190 },
    { id: "w15", log_date: "2026-12-31", workout_type: "walk_run", source: "google_fit_img", title: "Đi bộ cả ngày (Google Fit 16.418 bước)", duration_min: 123, distance_km: 11.2, steps: 16418, heart_points: 88, kcal_min: 540, kcal_max: 620, kcal_avg: 580 },
    { id: "w16", log_date: "2027-01-01", workout_type: "walk_run", source: "google_fit_img", title: "Chạy nhẹ / đi bộ chiều (Google Fit)", start_time: "17:40", end_time: "19:16", duration_min: 96, distance_km: 7.98, steps: 10970, heart_points: 104, pace: "12:05/km", kcal_min: 448, kcal_max: 448, kcal_avg: 448 },
    { id: "w17", log_date: "2027-01-01", workout_type: "emi_wong", source: "youtube", title: "Emi Wong - 30 Min Cardio", duration_min: 30, kcal_min: 150, kcal_max: 230, kcal_avg: 190 },
  ];

  const presets: PresetItem[] = [
    { id: "p1", kind: "meal", name: "2 quả trứng luộc", meal_type: "breakfast", kcal_min: 140, kcal_max: 160, protein_g: 12, carbs_g: 1, fat_g: 10, sodium_level: "low", tags: ["giàu đạm"] },
    { id: "p2", kind: "meal", name: "Pepsi chanh không calo 390ml", meal_type: "lunch", kcal_min: 0, kcal_max: 0, protein_g: 0, carbs_g: 0, fat_g: 0, sodium_level: "low", tags: ["nước ngọt 0 calo"] },
    { id: "p3", kind: "meal", name: "1 hộp Ovaltine 180ml", meal_type: "breakfast", kcal_min: 105, kcal_max: 135, protein_g: 3, carbs_g: 18, fat_g: 3, sodium_level: "low", tags: ["đồ uống ngọt"] },
    { id: "p4", kind: "meal", name: "Cơm + thịt bê xào hành tây", meal_type: "lunch", kcal_min: 520, kcal_max: 720, protein_g: 28, carbs_g: 60, fat_g: 18, sodium_level: "normal", tags: ["xào"] },
    { id: "p5", kind: "meal", name: "1 quả táo", meal_type: "snack", kcal_min: 70, kcal_max: 95, protein_g: 0, carbs_g: 20, fat_g: 0, sodium_level: "low", tags: ["trái cây"] },
    { id: "p6", kind: "workout", name: "Emi Wong - 20p Standing Abs", workout_type: "emi_wong", kcal_min: 90, kcal_max: 140, duration_min: 20, protein_g: 0, carbs_g: 0, fat_g: 0, sodium_level: "low", tags: [], video_url: "https://www.youtube.com/watch?v=_rp6OqtbVR0" },
    { id: "p7", kind: "workout", name: "Emi Wong - 30p Walking Cardio", workout_type: "emi_wong", kcal_min: 150, kcal_max: 230, duration_min: 30, protein_g: 0, carbs_g: 0, fat_g: 0, sodium_level: "low", tags: [], video_url: "https://www.youtube.com/watch?v=ow3hpYJqYEI" },
    { id: "p8", kind: "workout", name: "Emi Wong - 60p Walking Workout", workout_type: "emi_wong", kcal_min: 280, kcal_max: 420, duration_min: 60, protein_g: 0, carbs_g: 0, fat_g: 0, sodium_level: "low", tags: [], video_url: "https://www.youtube.com/watch?v=VWDnBWyKZ1Y" },
  ];

  return { profile: { ...DEFAULT_PROFILE }, checkins, meals, workouts, presets };
}
