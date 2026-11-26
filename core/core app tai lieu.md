# 📑 TÀI LIỆU TOÀN DIỆN VỀ CORE APP
### (Dành cho Chuyên gia Đánh giá: Màu sắc, Tính năng, Bố cục & Kiến trúc Chi tiết)

---

## 1. THÔNG TIN TỔNG QUAN

- **Tên dự án:** CORE (Tên nội bộ: `kinetix`)
- **Định vị:** *Premium Training Operating System* — Hệ điều hành tập luyện cá nhân cao cấp.
- **Nền tảng:** iOS & Android (Cross-platform).
- **Kiến trúc:** **Local-First (SQLite cục bộ)** — 100% Offline, hoạt động độc lập không cần Internet, tốc độ tức thì, dữ liệu người dùng được bảo vệ riêng tư tuyệt đối trên máy.
- **Công nghệ chính:** React Native 0.81.5, Expo SDK 54, Expo Router v6, Reanimated 4.x, expo-sqlite, expo-haptics.

---

## 2. HỆ THỐNG MÀU SẮC & DESIGN TOKENS (COLOR SYSTEM)

CORE theo ngôn ngữ thiết kế **Obsidian Dark & Minimalist Grayscale**, tối ưu cho màn hình OLED với độ tương phản cao và chiều sâu:

### 2.1. Phân cấp Nền & Bề mặt (Backgrounds & Surfaces)
- **`#050505` (`bg`):** Nền đen tuyệt đối của toàn bộ ứng dụng (Pure OLED Black), tiết kiệm pin tối đa.
- **`#0B0B0B` (`panel`):** Nền của các khối khung lớn, bảng điều khiển phụ.
- **`#111111` (`card`):** Nền chuẩn của các thẻ thành phần chính (`CoreCard`).
- **`#151515` (`innerCard`):** Nền của các thẻ lồng nhau (Nested cards, ô nhập set, danh sách bài tập nhỏ).
- **`#181818` (`surface`):** Nền của các nút bấm thứ cấp, ô nhập liệu không kích hoạt.
- **`rgba(255, 255, 255, 0.04)` (`elevatedControl`):** Lớp phủ nổi cho các nút điều khiển nhỏ, thanh trượt.

### 2.2. Hiệu ứng Kính Mờ (Glassmorphism & Blur Tokens)
- **`rgba(11, 11, 11, 0.72)` (`surfaceGlass`):** Nền kính mờ của thanh Floating Bottom Navigation và Header nổi.
- **`rgba(10, 10, 10, 0.88)` (`glassBg`):** Nền bán trong suốt của các Modal và Bottom Sheet khi kéo lên.
- **`rgba(255, 255, 255, 0.06)` (`glassBorder`):** Đường viền kính siêu mảnh bao quanh các thẻ và thanh điều hướng.
- **`rgba(255, 255, 255, 0.04)` (`glassHighlight`):** Vệt sáng phản chiếu mép trên (Top Inner Highlight) tạo độ sâu 3D tinh tế.
- **`rgba(0, 0, 0, 0.55)` (`shadow`):** Đổ bóng khuếch tán diện rộng (không viền đen cứng).

### 2.3. Phân cấp Màu chữ (Typography Contrast)
- **`#FFFFFF` (`text`):** Chữ chính (Tiêu đề, số tạ, số lần lặp, tên bài tập) — Độ tương phản 100%.
- **`#A3A3A3` (`textSecondary`):** Chữ phụ (Nhãn đơn vị kg/reps, mô tả bài tập, trạng thái ngày).
- **`#6B6B6B` (`textTertiary`):** Chữ cấp 3 (Placeholder ô nhập liệu, ghi chú nhỏ, ngày tháng cũ).

### 2.4. Màu Nhấn Vi Mô (Micro-Accent Colors — Giới hạn dưới 5% UI)
- **`#D4AF37` / `#B8860B` (`gold`):** Chỉ dùng làm điểm nhấn thành tích đặc biệt: phá kỷ lục cá nhân (PR), cúp thành tích, hoặc streak milestone.
- **`rgba(212, 175, 55, 0.2)` (`goldMuted`):** Nền vệt mờ phát sáng nhẹ phía sau thẻ PR.
- **`#5E92F3` (`blue`):** Chỉ số tính nhất quán (Consistency Score) trên Profile.
- **`#EF4444` / `#DC2626` (`danger`):** Hành động xóa hiệp, hủy buổi tập, cảnh báo hiệp chưa hoàn thành.

---

## 3. QUY CHUẨN TYPOGRAPHY, BO GÓC & KHOẢNG CÁCH

### 3.1. Thang Kích Thước Chữ (Font Sizes)
- **11px (`xs`):** Nhãn chip phân loại, huy hiệu RPE, ngày tháng nhỏ.
- **13px (`sm`):** Nhãn phụ, chú thích form tập, ghi chú hiệp.
- **15px (`md`):** Nội dung văn bản thông thường, giá trị input.
- **18px (`lg`):** Tiêu đề mục, tên bài tập, số hiệp tập.
- **21px (`xl`):** Tiêu đề card chính, tiêu đề modal.
- **30px (`xxl`):** Tiêu đề màn hình lớn.
- **36px (`hero`):** Đồng hồ đếm thời gian tập, volume lớn.
- **48px (`stat`):** Bộ đếm Streak ngày, điểm số % nhất quán.
- **Font Weights:** `normal: 400`, `medium: 500`, `semibold: 600`, `bold: 700`, `heavy: 800`, `black: 900`.

### 3.2. Thang Bo Góc (Border Radius)
- **10px (`sm`):** Huy hiệu RPE, nhãn nhóm cơ.
- **14px (`chip / smallButton`):** Nút chọn nhỏ, chip mục tiêu cá nhân.
- **16px (`input / row / button`):** Ô nhập tạ, hàng set, nút phụ.
- **20px (`md / card`):** Thẻ bài tập thông thường.
- **24px (`lg / mainCard`):** Thẻ tổng kết lớn, thẻ bài tập hôm nay.
- **28px (`xl / largeContainer`):** Khung Onboarding, Bottom Sheet lớn.
- **32px (`nav`):** Thanh Floating Bottom Navigation.
- **9999px (`pill`):** Nút hoàn thành hình viên thuốc.

### 3.3. Quy Chuẩn Khoảng Cách (Spacing Grid)
`xs: 4px` | `sm: 8px` | `md: 16px` | `lg: 24px` | `xl: 32px` | `xxl: 48px`

---

## 4. BỐ CỤC ĐIỀU HƯỚNG & THANH FLOATING BOTTOM NAV

- **Vị trí thanh điều hướng:** Nổi cách đáy màn hình **24px** (iOS) hoặc **16px** (Android).
- **Kích thước:** Chiều cao cố định **72px**, chiều rộng chiếm **86%** chiều ngang màn hình, căn giữa tuyệt đối.
- **Chất liệu:** Kính lỏng `rgba(11, 11, 11, 0.72)` + Blur 24px, viền kim loại mảnh `0.06`.
- **Cơ chế chuyển tab:** Lớp nền viên thuốc (Active Pill) trượt mượt mà theo cử chỉ chuyển tab.

### Cấu trúc 5 Tab:
1. **Home (`/`):** Dashboard ngày, Streak kỷ luật, bài tập hôm nay, lịch sử tập.
2. **Plan (`/plan`):** Quản lý toàn bộ cấu trúc tuần (PPL, Upper/Lower...), phân bổ ngày tập và ngày nghỉ.
3. **Add (`/add`):** Nút hành động trung tâm (Quick Action) để bắt đầu tập ngay hoặc tạo bài mới.
4. **Progress (`/progress`):** Biểu đồ thể tích nâng (Volume Chart), Kỷ lục cá nhân (PR), Cân nặng & Body Check-in.
5. **Profile (`/profile`):** Thể trạng cá nhân, độ nhất quán %, thư viện ảnh vóc dáng, cài đặt hệ thống.

---

## 5. TẤT TẦN TẬT CÁC TÍNH NĂNG VÀ THÀNH PHẦN TRONG APP

### 5.1. Màn hình Trang Chủ (Home Dashboard)
- **Header:** Lời chào theo thời gian trong ngày + Tên người dùng.
- **Bộ đếm Streak:** Ngọn lửa vàng kim, số ngày liên tục, cơ chế bảo lưu (Freeze days) khi cần nghỉ hồi phục.
- **Thanh lịch tuần (Horizontal Weekly Calendar Strip):** 7 ngày trượt ngang hiển thị trạng thái ngày đã tập, ngày nghỉ, ngày sắp tập; chạm vào xem lại bài tập.
- **Thẻ Buổi Tập Hôm Nay (Hero Workout Card):**
  - Tên routine (VD: *Push Day - Ngực & Tay Sau*).
  - Nhãn các nhóm cơ mục tiêu (Primary muscles tags).
  - Số lượng bài tập dự kiến, thời gian ước tính (phút).
  - Nút lớn **"BẮT ĐẦU BUỔI TẬP"** viền vệt sáng gradient.
  - Nút **"Đổi buổi tập khác"** (mở danh sách routine có sẵn để hoán đổi).
- **Trạng thái Ngày Nghỉ (Rest Day View):** Khi hôm nay là ngày nghỉ, giao diện hiển thị thông điệp phục hồi cơ bắp kèm nút bấm cho phép bắt đầu tập tự do nếu muốn.
- **Lịch Sử Buổi Tập Gần Nhất (Recent Sessions List):** Xem lại chi tiết từng buổi tập đã hoàn thành với 3 thông số: Thời gian, Sản lượng Volume (kg) và Tổng số Sets.

### 5.2. Màn hình Tập Luyện Trực Tiếp (Active Workout Engine)
- **Thanh Header:** Nút thu nhỏ/hủy, đồng hồ đếm giờ tập thực tế (`00:00:00`), nút **"KẾT THÚC"** màu trắng viền titan.
- **Danh sách Bài Tập (Exercise Cards):** Hình minh họa động tác (GIF / Image), menu tùy chọn (xem form chuẩn, hoán đổi bài, xem lịch sử mức tạ, xóa bài).
- **Hàng Nhập Liệu Từng Hiệp (Set Row Component):**
  - Đổi loại Set: `W` (Khởi động), `N` (Chính), `D` (Drop set), `F` (Failure).
  - Dữ liệu mờ hiệp trước (Previous Ghost Data): Hiển thị mức tạ và reps buổi trước để người dùng vượt ngưỡng.
  - Thước cuộn **Ruler Picker**: Kéo mượt từ 0.5kg đến 300kg hoặc gõ số.
  - Nút tăng giảm reps nhanh `+1 / -1`.
  - Đánh giá chỉ số nỗ lực RPE (6 đến 10).
  - Checkbox hoàn thành: Tích vào sẽ rung haptic nhẹ và kích hoạt đồng hồ nghỉ.
  - Vuốt sang trái (Swipe-to-delete) để xóa hiệp.
- **Đồng Hồ Nghỉ Nổi (Floating Rest Timer Widget):** Bong bóng nổi góc dưới, vòng tròn SVG đếm ngược, nút `+15s`, `+30s`, `-15s`, nút `BỎ QUA` (Skip), chạy ngầm chính xác kể cả khi tắt màn hình.
- **Màn hình Tổng Kết Buổi Tập (Celebration Summary Modal):**
  - 4 thông số: Thời gian tổng, Volume tổng (kg) kèm % tăng trưởng so với buổi trước, Tổng Sets, Tổng Reps.
  - Thẻ Kỷ Lục Cá Nhân Mới (PR Card): Tự động phát sáng viền vàng gold khi đạt kỷ lục mới (Max Weight, Max Reps, hoặc 1RM).
  - Biểu đồ phân bố cơ bắp (Muscle Distribution Bar): Thể hiện % tải trọng dồn vào các nhóm cơ.
  - Ô ghi chú cảm nhận buổi tập và ô chụp ảnh check-in vóc dáng.

### 5.3. Màn hình Lịch Trình (Plan Management)
- Xem và chỉnh sửa giáo án 7 ngày trong tuần.
- Tùy chỉnh danh sách bài tập, số hiệp, số reps mục tiêu và thời gian nghỉ của từng bài.
- Bật/tắt trạng thái ngày nghỉ (Rest Day).
- **Trình Tạo Giáo Án Thông Minh (Plan Generator):** Tự động sinh giáo án cá nhân theo số ngày tập (2–6 ngày), mục tiêu (Tăng cơ, Sức mạnh, Cắt nét), thiết bị (Gym đầy đủ, Dumbbell tại nhà, Calisthenics) và nhóm cơ ưu tiên.

### 5.4. Màn hình Tiến Độ & Phân Tích (Progress & Analytics)
- Bộ lọc thời gian: 7 ngày, 30 ngày, 3 tháng, Tất cả.
- **Biểu đồ Volume:** Đường cong tải trọng mượt mà theo tuần/tháng, chạm điểm neo để xem số liệu chi tiết.
- **Bảng Kỷ Lục PRs:** Theo từng bài tập lớn (Squat, Bench Press, Deadlift, Overhead Press, Pull-up...), hiển thị Mức tạ kỷ lục, Số reps kỷ lục và Ước tính 1RM tối đa (theo công thức Epley/Brzycki).
- **Theo dõi Cân nặng:** Biểu đồ biến thiên cân nặng cơ thể theo thời gian.

### 5.5. Màn hình Hồ Sơ Cá Nhân (Athlete Profile)
- Ảnh đại diện vòng kép titan kim loại (`['#3A3A3C', '#242426']`).
- Tên vận động viên + Nhãn mục tiêu cá nhân.
- **Thống Kê Hiệu Suất Tổng (Performance Hub):** Điểm số kỷ luật Consistency Score (%), Tổng số buổi tập, Tổng số tấn tạ đã nâng.
- **Thư Viện Ảnh Check-in Vóc Dáng (Body Transformation Gallery):** Lưới ảnh 3 cột lưu trữ hình ảnh sau các buổi tập.

### 5.6. Màn hình Cài Đặt Hệ Thống (Settings)
- Lịch nhắc nhở tập luyện kèm bộ chọn giờ (Time Picker).
- Tùy chọn ngôn ngữ: Tiếng Việt và Tiếng Anh (chuyển đổi tức thì).
- Quản trị dữ liệu cục bộ: Xuất file sao lưu (JSON/SQLite Backup), Nhập khôi phục dữ liệu, Khôi phục cài đặt gốc an toàn 2 bước.

---

## 6. BẢN ĐỒ GIẢI PHẪU CƠ BẮP TƯƠNG TÁC 2D (MUSCLE MAP ENGINE)

- Đồ họa vector SVG mô phỏng giải phẫu học cơ thể người với 2 giới tính (Nam & Nữ) và 2 góc nhìn (Trước & Sau).
- Phân tách rõ các bó cơ: Ngực trên, ngực giữa, vai trước, vai giữa, vai sau, lưng xô, cầu vai, bắp tay trước, bắp tay sau, bụng, liên sườn, đùi trước, đùi sau, mông, bắp chuối.
- **Bản đồ nhiệt (Volume Heatmap):** Tự động đổi màu từ xám nền (`#1E1E1E`) sang bạc trung tính (`#555555`) và sáng nổi bật (`#FFFFFF` / `#D4AF37`) theo tỷ lệ % khối lượng tạ tác động vào từng nhóm cơ.

---

## 7. CÁC TỐI ƯU HÓA ĐẶC BIỆT GẦN ĐÂY

1. **Gỡ bỏ hoàn toàn yếu tố game hóa:** Đã xóa toàn bộ nhiệm vụ hệ thống (System Quests), thanh tích lũy điểm kinh nghiệm (XP) và danh hiệu ảo. Giữ cho ứng dụng thuần túy là một công cụ ghi nhận và phân tích thể lực chuyên nghiệp.
2. **Loại bỏ 100% âm thanh (SFX):** Dỡ bỏ toàn bộ việc nạp 15 tệp âm thanh `.mp3` vào bộ nhớ, giúp ứng dụng nhẹ hơn, giảm hao pin, tiết kiệm RAM và khởi động tức thì.
3. **Phản hồi xúc giác cơ học (Haptics):** Mọi thao tác cuộn thước tạ, tích hoàn thành set, chuyển tab đều có rung phản hồi xúc giác tinh tế.
4. **Cơ sở dữ liệu SQLite độc lập:** Lưu trữ offline 100% trên máy người dùng, không phụ thuộc internet khi tập ở các phòng gym tầng hầm.
