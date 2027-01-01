-- ============================================================
-- Rellia Fit - Dữ liệu mẫu import từ nhật ký 23/12/2026 - 01/01/2027
-- ============================================================

INSERT INTO user_profile (
  id, display_name, start_weight_kg, current_weight_kg, target_weight_kg,
  height_cm, bmr_kcal, tdee_base_kcal, daily_target_min, daily_target_max
) VALUES (
  1, 'Bạn', 76.00, 70.00, 65.00,
  172.0, 1670, 2150, 1950, 2100
)
ON CONFLICT (id) DO NOTHING;

-- Daily check-ins
INSERT INTO daily_checkins (log_date, health_status, water_ml, weight_kg, notes, ai_summary) VALUES
('2026-12-23', 'normal', 2000, 70.4, 'Trời lạnh nên tập Emi Wong trong nhà thay vì chạy ngoài trời.', 'Thích ứng thời tiết tốt: 60p Emi Wong + 20p bụng đứng. Nạp quanh 1.630–2.170 kcal, thâm hụt ổn định.'),
('2026-12-24', 'normal', 1800, 70.3, 'Noel, có uống trà thạch đào Highlands size M.', 'Ngày lễ quanh mức hòa vốn đến dư nhẹ. Điểm sáng là vẫn hoàn thành 76p đi bộ/chạy nhẹ + 30p Emi Wong.'),
('2026-12-25', 'normal', 2000, 70.5, 'Sau tối hơi lười nên bỏ Emi Wong.', 'Đi bộ 7,03 km (89 điểm nhịp tim) gánh tốt bữa trưa Lotteria. Nghỉ Emi Wong hợp lý.'),
('2026-12-26', 'normal', 2100, 70.2, 'Phá kỷ lục đi bộ/chạy nhẹ hơn 8,11 km.', 'Vận động cực cháy: 92p, 10.982 bước + 30p Emi Wong. Thâm hụt trung bình ~650–750 kcal.'),
('2026-12-27', 'normal', 2200, 70.1, 'Đi Big C + chạy nhẹ/đi bộ chiều. Tổng tuần 631/150 điểm nhịp tim.', 'Tổng cộng 16.343 bước trong ngày, giữ nhịp cực đều dù cuối tuần.'),
('2026-12-28', 'headache', 1900, 70.2, 'Ốm và đau đầu nhưng vẫn cố đi bộ 62p + 30p Emi Wong.', 'Cảnh báo: khi đau đầu/ốm nên ưu tiên hồi phục, không nên ép tập Emi Wong.'),
('2026-12-29', 'headache', 2000, 70.0, 'Vẫn hơi đau đầu nhẹ, bỏ Emi Wong sau tối.', 'Quyết định đúng khi nghỉ Emi Wong. Bữa sáng 2 trứng luộc rất gọn, bổ sung thêm trưa bê xào nên an toàn trên BMR.'),
('2026-12-30', 'tired', 2100, 70.1, 'Đỡ đau đầu. Trưa liên hoan công ty ở Bánh canh ghẹ 69.', 'Hòa vốn đến thâm hụt nhẹ — rất ổn cho ngày liên hoan. Tối chọn topping luộc thông minh.'),
('2026-12-31', 'normal', 1900, 70.3, 'Giao thừa, đi chơi về muộn nên không tập Emi Wong.', 'Tổng 16.418 bước gánh lại bữa tối Indomie + trà dứa size L. Quanh hòa vốn.'),
('2027-01-01', 'normal', 2000, 70.4, 'Mùng 1 liên hoan lẩu riêu sa tế nhà ngoại.', 'Vận động chiều 96p / 7,98 km + 30p Emi Wong giúp ngày mùng 1 vẫn thâm hụt nhẹ.')
ON CONFLICT (log_date) DO NOTHING;

-- Body metrics
INSERT INTO body_metrics (log_date, weight_kg, waist_cm, notes) VALUES
('2026-12-23', 70.4, NULL, 'Bắt đầu ghi nhận chuỗi check-in'),
('2026-12-26', 70.2, NULL, 'Sau buổi phá kỷ lục 8,11 km'),
('2026-12-29', 70.0, NULL, 'Cân nhẹ nhất chuỗi'),
('2027-01-01', 70.4, NULL, 'Giữ nước nhẹ sau 31/12 & lẩu sa tế mùng 1');

-- Meals (23/12 - 01/01)
INSERT INTO meals (log_date, meal_type, description, kcal_min, kcal_max, protein_g, carbs_g, fat_g, sodium_level, tags, ai_notes) VALUES
('2026-12-23', 'breakfast', '1 góc bánh chưng rán (không nhân, không thịt)', 210, 300, 4, 34, 10, 'normal', ARRAY['chiên', 'tinh bột'], 'Nếp rán hút dầu khá mạnh dù không có thịt.'),
('2026-12-23', 'lunch', 'Cơm + thịt bê xào hành tây sả + Pepsi chanh 0 calo 390ml', 550, 770, 28, 65, 20, 'normal', ARRAY['xào', 'nước ngọt 0 calo'], 'Pepsi 0 calo giúp tiết kiệm ~150 kcal.'),
('2026-12-23', 'dinner', '1 bát bún ngan măng + gan + 2-3 miếng giò sống + 1 mọc', 550, 700, 32, 62, 18, 'high', ARRAY['nước dùng', 'natri cao'], 'Nước măng và giò sống/mọc nhiều natri.'),
('2026-12-23', 'snack', '1 quả dừa tươi', 180, 240, 2, 24, 9, 'low', ARRAY['trái cây'], 'Bù nước và điện giải tốt.'),

('2026-12-24', 'breakfast', '1 bánh mì sandwich sữa', 260, 340, 8, 42, 9, 'normal', ARRAY['bánh ngọt'], NULL),
('2026-12-24', 'lunch', 'Cơm + ba chỉ xào chua ngọt hành phi + khoai tây chiên', 720, 960, 26, 82, 34, 'high', ARRAY['chiên', 'nhiều dầu', 'sốt ngọt'], 'Bữa nặng nhất trong ngày do ba chỉ + khoai chiên.'),
('2026-12-24', 'afternoon', 'Fuze Tea chanh dây hạt chia 450ml + Trà thạch đào Highlands size M', 500, 680, 3, 118, 2, 'low', ARRAY['đồ uống ngọt', 'lễ'], 'Noel nên thưởng thức thoải mái, ngày mai cân bằng lại.'),
('2026-12-24', 'dinner', '1,5 bát cơm + heo sữa quay phần vai + ít ba chỉ chua ngọt thừa + măng', 520, 695, 34, 62, 24, 'high', ARRAY['quay', 'natri cao'], NULL),

('2026-12-25', 'breakfast', '1 cốc cháo trai lớn (không quẩy, không hành phi)', 200, 290, 12, 38, 4, 'normal', ARRAY['nhẹ bụng'], 'Bỏ quẩy/hành phi giảm được ~100 kcal.'),
('2026-12-25', 'lunch', 'Mì Ý + 1 phần cánh gà rán Lotteria + Pepsi cỡ bé', 760, 1050, 30, 88, 36, 'high', ARRAY['chiên', 'đồ uống ngọt', 'fastfood'], NULL),
('2026-12-25', 'dinner', 'Cơm + cá chiên tẩm bột Aji-Quick + trà tắc lớn + 1/3 cốc nước dừa + 1 táo', 760, 1070, 26, 98, 28, 'normal', ARRAY['chiên', 'đồ uống ngọt'], NULL),

('2026-12-26', 'lunch', '1 suất cơm tấm sườn bì chả trứng + canh chua', 850, 1150, 42, 96, 36, 'high', ARRAY['nhiều dầu', 'natri cao'], 'Sườn + bì + dầu hành chiếm phần lớn calo.'),
('2026-12-26', 'afternoon', '2 bánh gà + Coca 250ml', 470, 630, 16, 62, 20, 'high', ARRAY['chiên', 'đồ uống ngọt'], NULL),
('2026-12-26', 'dinner', 'Phở xào bò + hành tây + hành khô + nước chanh', 490, 650, 28, 60, 18, 'high', ARRAY['xào'], NULL),

('2026-12-27', 'lunch', 'Bún cá + giò tai + đậu', 450, 600, 26, 54, 15, 'high', ARRAY['nước dùng'], NULL),
('2026-12-27', 'afternoon', '1 kem ốc quế vani + 1 bim bim Marine Boy Gà bơ tỏi 35g', 350, 450, 6, 52, 16, 'normal', ARRAY['ăn vặt', 'đồ ngọt'], 'Bỏ sáng dễ làm thèm vặt buổi chiều.'),
('2026-12-27', 'dinner', '1 bát cơm + 1,5 con chim bồ câu rán', 550, 770, 34, 42, 28, 'normal', ARRAY['chiên'], NULL),
('2026-12-27', 'snack', '2 quả hồng xiêm', 190, 270, 2, 50, 2, 'low', ARRAY['trái cây'], NULL),

('2026-12-28', 'breakfast', '1 bánh bun custard matcha', 300, 410, 7, 46, 13, 'normal', ARRAY['bánh ngọt'], NULL),
('2026-12-28', 'lunch', 'Cơm + ba chỉ sốt chua ngọt + dưa chuột + rong biển 4g + trà bí đao ít đường 310ml', 610, 830, 22, 68, 28, 'normal', ARRAY['sốt ngọt'], NULL),
('2026-12-28', 'dinner', '1 bát cơm + ba chỉ sốt chua ngọt + 1 trứng ốp + rong biển 4g + thạch dừa 450g', 640, 900, 26, 74, 29, 'normal', ARRAY['sốt ngọt', 'chiên'], NULL),
('2026-12-28', 'snack', 'Hoa quả (hồng xiêm, táo, đu đủ)', 120, 170, 1, 32, 0, 'low', ARRAY['trái cây'], NULL),

('2026-12-29', 'breakfast', '2 quả trứng luộc chấm gia vị Hảo Hảo + 1 hộp Ovaltine 180ml', 250, 310, 15, 22, 12, 'normal', ARRAY['giàu đạm'], 'Bữa sáng gọn, dễ tiêu khi đau đầu.'),
('2026-12-29', 'lunch', 'Cơm + thịt bê xào hành tây', 520, 720, 28, 60, 18, 'normal', ARRAY['xào'], 'Bữa bổ sung nhớ ra cuối ngày.'),
('2026-12-29', 'dinner', '1,5 bát cơm + 3 cánh gà chiên bột Aji-Quick + bột chiên giòn phô mai', 960, 1335, 36, 98, 46, 'high', ARRAY['chiên', 'nhiều dầu'], 'Khá nặng bụng khi đang đau đầu.'),
('2026-12-29', 'snack', 'Ít hoa quả (đu đủ, táo, hồng xiêm)', 110, 155, 1, 29, 0, 'low', ARRAY['trái cây'], NULL),

('2026-12-30', 'breakfast', '2 bánh bao hấp trứng cút Mỹ Hương', 380, 480, 14, 58, 13, 'normal', ARRAY['tinh bột'], NULL),
('2026-12-30', 'lunch', 'Liên hoan Bánh canh ghẹ 69 (1 bát vừa + mực/tôm chiên + ngao hấp + mía ngô)', 860, 1220, 32, 108, 28, 'high', ARRAY['liên hoan', 'chiên', 'đồ uống ngọt'], NULL),
('2026-12-30', 'afternoon', '1 chai C2 táo 355ml', 120, 140, 0, 32, 0, 'low', ARRAY['đồ uống ngọt'], NULL),
('2026-12-30', 'dinner', '1 bát miến trộn vừa (măng, ngan, 4 chả cá luộc, 2 đậu hũ phô mai luộc, 1 mandu)', 530, 710, 32, 66, 18, 'high', ARRAY['luộc', 'natri cao'], 'Chọn topping luộc giảm dầu đáng kể.'),
('2026-12-30', 'snack', '2 quả táo + ổi', 230, 320, 2, 60, 0, 'low', ARRAY['trái cây'], NULL),

('2026-12-31', 'breakfast', 'Bánh mì xúc xích trứng pate + 1 hộp Ovaltine', 530, 680, 20, 58, 25, 'high', ARRAY['tinh bột', 'chế biến sẵn'], NULL),
('2026-12-31', 'lunch', 'Mì vằn thắn trộn + trà dứa thạch konjac size L ToCoToCo', 830, 1090, 28, 124, 24, 'high', ARRAY['đồ uống ngọt', 'natri cao'], NULL),
('2026-12-31', 'dinner', '1,75 gói Indomie + 3 giò sống + 3 mọc + 3 chả cá + 2 đậu hũ phô mai + 1 mandu luộc', 880, 1190, 34, 102, 38, 'high', ARRAY['mì gói', 'natri cao', 'lễ'], NULL),

('2027-01-01', 'lunch', 'Lẩu riêu sa tế (nhiều rau, bò Mỹ, cá lăng, xúc xích, đậu hũ phô mai, đậu, váng đậu, bò xào)', 1120, 1600, 56, 48, 72, 'high', ARRAY['liên hoan', 'lẩu', 'natri cao'], 'Điểm sáng: chọn nhiều rau và cá lăng.'),
('2027-01-01', 'afternoon', '1 bát cháo sườn', 320, 440, 14, 48, 12, 'normal', ARRAY['tinh bột'], NULL),
('2027-01-01', 'dinner', '1 bánh chuối chiên + 1 quẩy chiên chấm mắm', 340, 480, 6, 48, 20, 'normal', ARRAY['chiên'], NULL),
('2027-01-01', 'snack', 'Hoa quả (táo, bưởi, ổi)', 220, 310, 2, 56, 0, 'low', ARRAY['trái cây'], NULL);

-- Workouts (23/12 - 01/01)
INSERT INTO workouts (log_date, workout_type, source, title, video_url, start_time, end_time, duration_min, distance_km, steps, heart_points, pace, kcal_min, kcal_max) VALUES
('2026-12-23', 'emi_wong', 'youtube', 'Emi Wong - 1 Hour Walking Workout', 'https://www.youtube.com/watch?v=VWDnBWyKZ1Y', NULL, NULL, 60, NULL, NULL, NULL, NULL, 280, 420),
('2026-12-23', 'emi_wong', 'youtube', 'Emi Wong - 20 Min Standing Abs', 'https://www.youtube.com/watch?v=_rp6OqtbVR0', NULL, NULL, 20, NULL, NULL, NULL, NULL, 90, 140),

('2026-12-24', 'walk_run', 'google_fit_img', 'Chạy nhẹ / đi bộ chiều (Google Fit)', NULL, '17:48', '19:08', 76, 6.51, 9096, 77, '11:40/km', 365, 365),
('2026-12-24', 'emi_wong', 'youtube', 'Emi Wong - 30 Min Walking Cardio', 'https://www.youtube.com/watch?v=ow3hpYJqYEI', NULL, NULL, 30, NULL, NULL, NULL, NULL, 150, 230),

('2026-12-25', 'walk_run', 'google_fit_img', 'Đi bộ chiều (Google Fit)', NULL, '17:44', '19:07', 83, 7.03, 9634, 89, '11:50/km', 386, 386),

('2026-12-26', 'walk_run', 'google_fit_img', 'Chạy nhẹ + đi bộ chiều (Google Fit)', NULL, '17:18', '18:50', 92, 8.11, 10982, 104, '11:25/km', 431, 431),
('2026-12-26', 'emi_wong', 'youtube', 'Emi Wong - 30 Min Cardio', NULL, NULL, NULL, 30, NULL, NULL, NULL, NULL, 150, 230),

('2026-12-27', 'walk_run', 'google_fit_img', 'Đi bộ buổi chiều (Google Fit)', NULL, '17:42', '19:06', 82, 7.16, 9700, 91, '11:45/km', 406, 406),
('2026-12-27', 'emi_wong', 'youtube', 'Emi Wong - 30 Min Cardio', NULL, NULL, NULL, 30, NULL, NULL, NULL, NULL, 150, 230),

('2026-12-28', 'walk_run', 'google_fit_img', 'Đi bộ chiều (Google Fit)', NULL, '17:49', '18:51', 62, 5.01, 6961, 61, '12:10/km', 291, 291),
('2026-12-28', 'emi_wong', 'youtube', 'Emi Wong - 30 Min Cardio', NULL, NULL, NULL, 30, NULL, NULL, NULL, NULL, 140, 210),

('2026-12-29', 'walk_run', 'google_fit_img', 'Đi bộ chiều (Google Fit)', NULL, '17:49', '19:01', 71, 5.65, 7859, 61, '12:40/km', 334, 334),

('2026-12-30', 'walk_run', 'google_fit_img', 'Đi bộ / chạy nhẹ chiều (Google Fit)', NULL, '17:53', '19:00', 66, 5.37, 7469, 66, '12:35/km', 314, 314),
('2026-12-30', 'emi_wong', 'youtube', 'Emi Wong - 30 Min Cardio', NULL, NULL, NULL, 30, NULL, NULL, NULL, NULL, 150, 230),

('2026-12-31', 'walk_run', 'google_fit_img', 'Đi bộ cả ngày (Google Fit 16.418 bước)', NULL, NULL, NULL, 123, 11.20, 16418, 88, NULL, 540, 620),

('2027-01-01', 'walk_run', 'google_fit_img', 'Chạy nhẹ / đi bộ chiều (Google Fit)', NULL, '17:40', '19:16', 96, 7.98, 10970, 104, '12:05/km', 448, 448),
('2027-01-01', 'emi_wong', 'youtube', 'Emi Wong - 30 Min Cardio', NULL, NULL, NULL, 30, NULL, NULL, NULL, NULL, 150, 230);

-- Presets (1-click quick add)
INSERT INTO presets (kind, name, meal_type, workout_type, kcal_min, kcal_max, duration_min, protein_g, carbs_g, fat_g, sodium_level, tags, video_url) VALUES
('meal', '2 quả trứng luộc', 'breakfast', NULL, 140, 160, NULL, 12, 1, 10, 'low', ARRAY['giàu đạm'], NULL),
('meal', 'Pepsi chanh không calo 390ml', 'lunch', NULL, 0, 0, NULL, 0, 0, 0, 'low', ARRAY['nước ngọt 0 calo'], NULL),
('meal', '1 hộp Ovaltine 180ml', 'breakfast', NULL, 105, 135, NULL, 3, 18, 3, 'low', ARRAY['đồ uống ngọt'], NULL),
('meal', 'Cơm + thịt bê xào hành tây', 'lunch', NULL, 520, 720, NULL, 28, 60, 18, 'normal', ARRAY['xào'], NULL),
('meal', '1 quả táo', 'snack', NULL, 70, 95, NULL, 0, 20, 0, 'low', ARRAY['trái cây'], NULL),
('workout', 'Emi Wong - 20p Standing Abs', NULL, 'emi_wong', 90, 140, 20, 0, 0, 0, 'low', ARRAY[]::text[], 'https://www.youtube.com/watch?v=_rp6OqtbVR0'),
('workout', 'Emi Wong - 30p Walking Cardio', NULL, 'emi_wong', 150, 230, 30, 0, 0, 0, 'low', ARRAY[]::text[], 'https://www.youtube.com/watch?v=ow3hpYJqYEI'),
('workout', 'Emi Wong - 60p Walking Workout', NULL, 'emi_wong', 280, 420, 60, 0, 0, 0, 'low', ARRAY[]::text[], 'https://www.youtube.com/watch?v=VWDnBWyKZ1Y');
