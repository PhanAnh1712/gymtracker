<USER_REQUEST>
# CORE UI/UX IMPROVEMENT SPEC

## Định vị: Premium Training Operating System

## 1. Định hướng UI/UX mới

Core không nên được thiết kế như một app gym phổ thông hoặc app game hóa nhiều màu. Core phải có cảm giác giống một **hệ điều hành tập luyện cao cấp**: tối, sâu, gọn, mượt, chính xác, đáng tin.

Người dùng mở app không nên thấy quá nhiều thứ cùng lúc. Mỗi màn hình chỉ nên trả lời một câu hỏi chính:

```text id="uiux_01"
Home: Hôm nay tôi cần làm gì?
Plan: Tuần này tôi tập như thế nào?
Active Workout: Tôi đang tập gì, nhập set thế nào cho nhanh?
Progress: Tôi có tiến bộ không?
Quest: Tôi cần hoàn thành mục tiêu gì?
Profile: Tôi là ai trong hành trình tập luyện này?
```

Tất cả UI phải phục vụ 3 cảm giác:

```text id="uiux_02"
Cao cấp: ít màu, typography mạnh, khoảng thở tốt, card có chiều sâu.
Nhanh: ít thao tác, nút lớn, input dễ bấm, không bị rối khi đang tập.
Mượt: chuyển cảnh mềm, bottom nav glass, animation không khựng.
```

---

# 2. Những lỗi UI/UX hiện tại cần sửa

## 2.1. Màu vàng đang bị dùng quá nhiều

Hiện tại Core có màu vàng kim cho streak, trophy, badge, progress, chart, calendar, avatar. Nếu dùng quá nhiều, app sẽ mất chất đen trắng premium và chuyển sang cảm giác game hóa hơi rẻ.

### Giải pháp

Màu chủ đạo vẫn là:

```text id="uiux_03"
Đen
Trắng
Xám
Glass blur
```

Màu vàng chỉ dùng như **micro-accent**, tối đa khoảng 5% giao diện.

Dùng vàng cho:

```text id="uiux_04"
PR thật sự quan trọng
Badge vừa unlock
Streak milestone
Ảnh workout trong calendar nếu cần nhấn nhẹ
```

Không dùng vàng cho mọi icon, mọi chart, mọi badge, mọi đường viền. Với trạng thái thường, dùng trắng/xám là đủ cao cấp.

---

## 2.2. Animation thăng cấp đang hơi game

Level Up scale từ 0.3 lên 1, rotate mạnh, vàng óng ánh sẽ tạo cảm giác giống game mobile. Với Core, animation nên có cảm giác thành tựu nhưng tiết chế.

### Giải pháp

Level Up modal nên:

```text id="uiux_05"
Scale từ 0.94 lên 1.0
Opacity từ 0 lên 1
TranslateY từ 12px về 0
Glow trắng rất nhẹ
Không rotate hoặc rotate tối đa 1 độ
Không confetti nhiều màu
```

Nếu có particle, chỉ dùng particle trắng nhỏ, ít, biến mất sau khoảng 1 giây.

---

## 2.3. Bottom Navigation chưa đủ premium

Bottom nav là điểm nhận diện quan trọng nhất. Nếu nó chỉ là thanh bo góc bình thường thì app chưa có cảm giác cao cấp.

### Giải pháp

Bottom nav phải là **Floating Liquid Glass Navigation**:

```text id="uiux_06"
Cách đáy: 22-26px
Rộng: 86% màn hình
Cao: 70-74px
Bo góc: 28-32px
Nền: rgba(18,18,18,0.72)
Blur: 22-30px
Border: rgba(255,255,255,0.08)
Inner highlight mép trên: rgba(255,255,255,0.06)
Shadow: mềm, rộng, không đen đặc
```

Active indicator không được nhảy cứng. Nó phải trượt như một lớp chất lỏng nhỏ nằm sau icon.

---

## 2.4. Profile đang quá nhiều thông tin

Profile hiện tại có avatar, XP, quick stats, chart, gallery ảnh, calendar ảnh, modal chi tiết. Ý tưởng tốt nhưng nếu tất cả ngang nhau thì màn hình bị nặng.

### Giải pháp

Profile chia thành 3 tầng:

```text id="uiux_07"
Tầng 1: Identity
Avatar, tên, level, streak, XP, fitness identity.

Tầng 2: Performance
Quick stats, chart, PR summary.

Tầng 3: Memory
Photo gallery, training calendar, workout history.
```

Thông tin chi tiết từng ngày không hiển thị ngay trên màn hình chính. Khi bấm vào ngày có tập, mở bottom sheet hoặc modal.

---

## 2.5. Active Workout cần ưu tiên tốc độ hơn thẩm mỹ

Khi người dùng đang tập, họ mệt, tay có mồ hôi, không muốn đọc nhiều chữ. Đây là màn hình cần UX thực dụng nhất.

### Giải pháp

Màn Active Workout phải có:

```text id="uiux_08"
Nút lớn
Input lớn
Ít chữ
Không nhiều card lồng nhau
Không animation dài
Tự lưu ngay khi nhập
Timer dễ thấy
Nút Complete Set cực kỳ dễ bấm
```

---

# 3. Design System cao cấp cho Core

## 3.1. Màu sắc

```text id="uiux_09"
Background: #050505
Background gradient top: #2A2A2A -> #050505
Card: #111111
Card elevated: #161616
Surface: #181818
Glass surface: rgba(18,18,18,0.72)
Text primary: #FFFFFF
Text secondary: #A3A3A3
Text muted: #6B6B6B
Border subtle: rgba(255,255,255,0.08)
Border active: rgba(255,255,255,0.28)
Accent white: #FFFFFF
Accent gold limited: #D4AF37
Danger muted: #7A1F1F
```

Quy tắc dùng màu:

```text id="uiux_10"
Text quan trọng: trắng
Text phụ: xám #A3A3A3
Text rất phụ: xám #6B6B6B
Nút chính: trắng nền, chữ đen
Nút phụ: trong suốt, viền trắng mờ
Trạng thái active: trắng hoặc glass sáng hơn
Trạng thái completed: opacity giảm, check trắng
Trạng thái premium reward: vàng rất ít
```

---

## 3.2. Bo góc

Bo góc phải mềm nhưng không quá tròn.

```text id="uiux_11"
Small chip: 10-12px
Input: 14-16px
Button: 16-18px
Card thường: 20-24px
Card lớn: 24-28px
Bottom sheet: 26-30px góc trên
Bottom nav: 28-32px
Avatar: tròn hoàn toàn
```

Không dùng card radius 36-40px quá nhiều vì sẽ tạo cảm giác trẻ con. Bottom nav có thể bo lớn hơn card, nhưng vẫn phải gọn.

---

## 3.3. Typography

Core nên dùng typography ít cấp độ nhưng mạnh.

```text id="uiux_12"
Hero title: 32px, weight 700-800
Screen title: 28-32px, weight 700
Card title: 18-22px, weight 600-700
Body: 15-16px, weight 400-500
Caption: 12-13px, weight 500
Number stat: 24-32px, weight 700-800
```

Quy tắc:

```text id="uiux_13"
Không dùng quá nhiều chữ in hoa
Không để paragraph dài trong card
Số liệu quan trọng phải lớn hơn label
Label luôn nhỏ và xám
Heading không nên quá sát mép trên
```

---

## 3.4. Spacing

Spacing là thứ làm app trông premium. Không được nhồi dày.

```text id="uiux_14"
Padding màn hình ngang: 20px
Padding card nhỏ: 16px
Padding card lớn: 20-24px
Khoảng cách giữa section: 28-36px
Khoảng cách giữa card: 12-16px
Khoảng cách dưới cùng để tránh bottom nav: 110-130px
```

---

# 4. Navigation UX

## 4.1. Bottom tabs

Dùng 5 tab:

```text id="uiux_15"
Home
Plan
Workout hoặc Add
Progress
Profile
```

Nếu giữ Quest riêng, dùng 5 tab:

```text id="uiux_16"
Home
Plan
Progress
Quest
Profile
```

Không nên để tab `add.tsx` là stub trung gian nếu người dùng bấm vào mà bị nhảy kỳ lạ. Nếu có nút Add Routine, nên làm rõ:

### Phương án tốt hơn

Dùng tab giữa là nút nổi “+” hoặc “Start”.

Khi bấm tab giữa:

```text id="uiux_17"
Không chuyển sang màn rỗng
Mở bottom sheet Quick Action
```

Bottom sheet hiện:

```text id="uiux_18"
Start today's workout
Create routine
Log body weight
Add progress photo
Quick log set
```

Như vậy người dùng bấm vào là có hành động rõ, không bị cảm giác lỗi.

---

## 4.2. Floating Bottom Nav interaction

### Khi bấm Home

Hiện Home screen. Bottom nav indicator trượt đến Home. Home content fade in + slide up 8px.

### Khi bấm Plan

Hiện Plan screen. Calendar strip ở trên, routine detail ở dưới. Nếu hôm nay có buổi tập, card hôm nay được highlight.

### Khi bấm nút giữa hoặc Workout

Mở quick action sheet hoặc chuyển sang Workout hub.

Workout hub gồm:

```text id="uiux_19"
Today's workout
My routines
Exercise library
Quick start empty workout
```

### Khi bấm Progress

Hiện chart, stats, PR.

### Khi bấm Profile

Hiện Athlete profile, ảnh, lịch sử, settings.

---

# 5. Home Screen UX chi tiết

## 5.1. Mục tiêu màn Home

Home không phải là dashboard nhiều dữ liệu. Home là màn “ra quyết định nhanh”.

Người dùng cần nhìn thấy ngay:

```text id="uiux_20"
Hôm nay có tập không?
Tập buổi gì?
Bấm đâu để bắt đầu?
Tiến độ tuần này ra sao?
```

## 5.2. Layout đề xuất

Từ trên xuống:

```text id="uiux_21"
1. Header
2. Today's workout card
3. Weekly progress mini row
4. Daily objective
5. Recovery note hoặc recent achievement
```

## 5.3. Header

Hiển thị:

```text id="uiux_22"
Today
Thứ Bảy, 14 tháng 6
```

Bên phải có compact streak pill:

```text id="uiux_23"
12 day streak
```

Streak pill nền glass, chữ trắng/xám. Không cần icon lửa vàng quá to.

### Bấm vào streak pill

Mở bottom sheet “Streak details”.

Bottom sheet gồm:

```text id="uiux_24"
Current streak
Best streak
This week completion
Rule: streak counts when you complete scheduled workouts
Mini calendar 7 ngày
```

Nút đóng ở dưới: “Done”.

---

## 5.4. Today's Workout Card

Card lớn nhất màn hình.

Nội dung:

```text id="uiux_25"
Upper Body Strength
Chest · Back · Shoulders
6 exercises
~58 min
Last session: +8% volume
```

Nút chính:

```text id="uiux_26"
Start Workout
```

Nút phụ nhỏ:

```text id="uiux_27"
Preview
Swap
```

### Bấm Start Workout

Luồng:

```text id="uiux_28"
1. Card scale xuống 0.98
2. Haptic nhẹ
3. Bottom nav trượt xuống ẩn
4. Workout card mở rộng hoặc màn Active Workout slide up
5. Tạo hoặc khôi phục workout_session active
6. Chuyển sang Active Workout
```

Nếu đã có buổi tập đang dở:

Hiện modal:

```text id="uiux_29"
Workout in progress
You have an unfinished Upper Body session.

Resume
Discard
```

Bấm Resume mở lại session cũ. Bấm Discard hỏi xác nhận lần nữa.

### Bấm Preview

Mở bottom sheet preview.

Nội dung:

```text id="uiux_30"
Tên buổi tập
Danh sách bài tập
Set x reps
Rest time
Nhóm cơ chính
Estimated duration
```

Mỗi exercise row có chevron. Bấm vào exercise row mở Exercise Detail.

### Bấm Swap

Mở bottom sheet “Swap workout” hoặc “Adjust today”.

Nội dung:

```text id="uiux_31"
Make it easier
Make it harder
Replace unavailable equipment
Shorten to 30 minutes
Move workout to another day
```

---

## 5.5. Weekly progress row

3 card nhỏ:

```text id="uiux_32"
Workouts
2 / 4

Volume
5.4k kg

Streak
12 days
```

### Bấm vào Workouts

Chuyển sang Plan tab, tự chọn tuần hiện tại.

### Bấm vào Volume

Chuyển sang Progress tab, focus vào chart volume.

### Bấm vào Streak

Mở streak detail sheet.

---

## 5.6. Daily Objective

Daily objective nên là một card gọn:

```text id="uiux_33"
Today's objective
Complete all sets in your main lift
0 / 1
+40 XP
```

### Bấm vào Daily Objective

Mở Quest detail bottom sheet:

```text id="uiux_34"
Tên nhiệm vụ
Mô tả
Tiến độ
XP reward
Why it matters
Related workout
```

Có nút “Go to Quest”.

---

# 6. Plan Screen UX chi tiết

## 6.1. Mục tiêu Plan

Plan giúp người dùng hiểu lịch tập tuần này và chỉnh lịch nhanh.

Câu hỏi màn này trả lời:

```text id="uiux_35"
Tôi tập ngày nào?
Mỗi ngày tập gì?
Tôi có thể sửa hoặc đổi bài không?
```

## 6.2. Header

```text id="uiux_36"
Plan
This week
```

Bên phải có nút “Edit week” hoặc icon calendar.

### Bấm Edit week

Mở màn hoặc bottom sheet:

```text id="uiux_37"
Change training days
Regenerate plan
Deload this week
Reset plan
```

---

## 6.3. Calendar Strip

7 ngày ngang:

```text id="uiux_38"
Mon Tue Wed Thu Fri Sat Sun
```

Mỗi ô có:

```text id="uiux_39"
Thứ
Ngày
Dot trạng thái
```

Trạng thái:

```text id="uiux_40"
Hôm nay: border trắng mờ
Đang chọn: nền trắng chữ đen
Đã tập: check nhỏ
Ngày nghỉ: dot xám
Có ảnh: mini camera hoặc thumbnail nhỏ
```

### Bấm vào một ngày

Routine Detail bên dưới đổi theo ngày đó.

Animation:

```text id="uiux_41"
Selected pill trượt sang ngày mới
Routine card fade + slide up 8px
Không reload khựng
```

---

## 6.4. Routine Detail Card

Nếu là ngày tập:

```text id="uiux_42"
Push Strength
6 exercises
~60 min
Chest · Shoulders · Triceps
```

Bên dưới là danh sách bài:

```text id="uiux_43"
1. Bench Press
4 sets · 6-8 reps · 120s rest

2. Incline Dumbbell Press
3 sets · 8-10 reps · 90s rest
```

### Bấm vào exercise row

Mở Exercise Detail.

### Swipe trái exercise row

Hiện actions:

```text id="uiux_44"
Swap
Remove
```

### Bấm Swap

Mở Swap Exercise sheet.

Sheet gồm:

```text id="uiux_45"
Current: Bench Press
Reason:
- Machine busy
- No equipment
- Too hard
- Too easy
- Pain/discomfort
```

Sau khi chọn reason, hiển thị danh sách bài thay thế:

```text id="uiux_46"
Dumbbell Bench Press
Machine Chest Press
Push-up
Cable Chest Press
```

Mỗi bài có tag:

```text id="uiux_47"
Same muscle
Less equipment
Easier
Joint-friendly
```

### Bấm Start this day

Nếu ngày được chọn là hôm nay hoặc người dùng muốn tập ngày khác, app mở Active Workout với routine đó.

Nếu là ngày nghỉ:

Hiện Rest Day card:

```text id="uiux_48"
Rest Day
Recovery matters.
Suggested:
10 min mobility
Walk 20 minutes
Drink enough water
```

Nút:

```text id="uiux_49"
Add optional workout
Move workout here
```

---

# 7. Active Workout UX chi tiết

## 7.1. Mục tiêu Active Workout

Đây là màn cần tốt nhất. Người dùng đang tập nên UI phải:

```text id="uiux_50"
Dễ nhìn khi mệt
Dễ bấm bằng một tay
Không cần suy nghĩ
Không mất dữ liệu
Không nhiều animation thừa
```

## 7.2. Layout tổng thể

Từ trên xuống:

```text id="uiux_51"
1. Top bar
2. Workout progress
3. Current exercise card
4. Set table
5. Rest timer hoặc next action
6. Bottom action area
```

Bottom nav phải ẩn trong màn này.

---

## 7.3. Top bar

Bên trái: nút X
Giữa: tên buổi tập
Bên phải: thời gian đã tập

```text id="uiux_52"
X      Push Strength      42:18
```

### Bấm X

Không thoát ngay. Mở confirm sheet:

```text id="uiux_53"
End or leave workout?

Save and exit
Discard workout
Cancel
```

Giải thích:

```text id="uiux_54"
Save and exit: lưu session active để quay lại sau
Discard workout: xóa buổi tập và set logs
Cancel: đóng sheet
```

Không dùng wording “Hủy buổi tập? tiến trình không lưu” ngay từ đầu vì gây sợ. Premium UX nên cho lựa chọn “Save and exit”.

---

## 7.4. Workout progress

Progress bar mỏng ở trên:

```text id="uiux_55"
Exercise 2 of 6
7 / 18 sets completed
```

Thanh progress màu trắng hoặc xám sáng. Không dùng vàng liên tục.

---

## 7.5. Current Exercise Card

Nội dung:

```text id="uiux_56"
Bench Press
Chest · Triceps · Front Delts
4 sets · 6-8 reps
Last: 75kg x 8
```

Có 3 nút nhỏ:

```text id="uiux_57"
Technique
History
Swap
```

### Bấm Technique

Mở bottom sheet:

```text id="uiux_58"
Video/image minh họa
Setup
Execution
Common mistakes
Safety cues
```

### Bấm History

Mở bottom sheet:

```text id="uiux_59"
Last sessions
75kg x 8
72.5kg x 9
70kg x 10

Best
80kg x 5
```

### Bấm Swap

Mở Swap Exercise sheet, giữ nguyên set target nếu bài thay thế tương đương.

---

## 7.6. Set Table

Set row phải to, rõ, dễ bấm.

Mỗi row:

```text id="uiux_60"
Set 1      Previous       kg input       reps input       check
           72.5 x 8       75             8               ○
```

Mobile layout nên gọn:

```text id="uiux_61"
1    Last 72.5×8     [75 kg]   [8 reps]   [✓]
```

Input rules:

```text id="uiux_62"
Keyboard numeric
Auto select value khi focus
Không che input bởi keyboard
Có Done button
Có haptic nhẹ khi check
Autosave ngay khi đổi weight/reps
```

### Bấm vào kg input

Hiện numeric keyboard. Giá trị được select sẵn. Người dùng gõ số mới. Sau khi blur, tự lưu.

Có thể thêm quick chips phía trên keyboard hoặc dưới input:

```text id="uiux_63"
-2.5
+2.5
+5
```

### Bấm vào reps input

Tương tự, có quick chips:

```text id="uiux_64"
-1
+1
+2
```

### Bấm check

Luồng:

```text id="uiux_65"
1. Validate kg/reps
2. Haptic medium
3. Check icon vẽ stroke trong 180ms
4. Row giảm opacity còn 0.55
5. Autosave set_log completed = 1
6. Cập nhật progress
7. Kiểm tra PR
8. Start rest timer
9. Focus chuyển sang set tiếp theo
```

Nếu kg/reps trống:

Hiện inline error nhỏ, không mở alert lớn:

```text id="uiux_66"
Enter weight and reps
```

### Bấm lại check ở set đã hoàn thành

Mở mini confirmation hoặc toggle về incomplete:

```text id="uiux_67"
Mark this set as incomplete?
Keep
Undo
```

Lý do: tránh người dùng bấm nhầm làm mất completed state.

---

## 7.7. Rest Timer

Rest timer nên nổi ở dưới, nhưng không chiếm quá nhiều.

Trạng thái đang nghỉ:

```text id="uiux_68"
Rest
01:28
+30s    Skip
```

Hoặc dạng compact floating timer:

```text id="uiux_69"
Rest 01:28     +30s     Skip
```

### Bấm +30s

Cộng 30 giây, haptic nhẹ, timer số scale nhẹ 1.04 rồi về 1.

### Bấm -30s

Nếu còn trên 30 giây, trừ 30 giây. Nếu còn dưới 30 giây, chuyển về 0 và kết thúc timer.

### Bấm Skip

Timer dừng, hiện trạng thái:

```text id="uiux_70"
Ready for next set
```

### Khi timer hết

```text id="uiux_71"
Haptic nhẹ
Text đổi thành Next set
Không dùng âm thanh mặc định
Không bật modal lớn
```

---

## 7.8. Chuyển bài tập

Khi hoàn thành tất cả set của bài hiện tại:

Hiện bottom prompt nhẹ:

```text id="uiux_72"
Bench Press completed
Next: Incline Dumbbell Press

Continue
Review sets
```

Bấm Continue:

```text id="uiux_73"
Exercise card slide left 12px + fade out
Exercise mới slide in 12px + fade in
Progress tăng mượt
```

---

## 7.9. Finish Workout

Nút Finish chỉ hiển thị rõ khi đã hoàn thành phần lớn buổi tập hoặc nằm ở cuối màn.

### Bấm Finish Workout

Nếu còn set chưa hoàn thành:

Hiện sheet:

```text id="uiux_74"
Finish workout?
You still have 4 sets incomplete.

Finish anyway
Continue workout
```

Nếu hoàn thành đủ:

Mở Workout Summary.

---

## 7.10. Workout Summary

Màn này phải premium, không game quá mức.

Nội dung:

```text id="uiux_75"
Workout Complete
Push Strength

58 min
12,450 kg
18 sets
156 reps
```

Nếu có PR:

```text id="uiux_76"
New PR
Bench Press
80kg x 5
```

XP:

```text id="uiux_77"
+180 XP
Level 8 progress 64%
```

Actions:

```text id="uiux_78"
Add photo
Save workout
Share later
```

### Bấm Add photo

Mở bottom sheet chọn:

```text id="uiux_79"
Take photo
Choose from library
Skip
```

Sau khi chọn ảnh:

```text id="uiux_80"
Ảnh hiện trong card bo góc 24px
Có nút Replace
Có nút Remove
```

### Bấm Save workout

```text id="uiux_81"
Cập nhật session completed
Cập nhật XP, streak, quest, PR
Lưu photo_uri nếu có
Quay về Home hoặc Profile
```

Sau khi save, Home hiển thị recent achievement card trong lần mở đầu tiên.

---

# 8. Exercise Detail UX chi tiết

## 8.1. Mục tiêu

Exercise Detail giúp người dùng tập đúng, không làm họ đọc quá nhiều.

## 8.2. Layout

```text id="uiux_82"
Media preview
Exercise name
Muscle chips
Quick stats
Accordion sections
```

Nội dung:

```text id="uiux_83"
Bench Press
Chest · Triceps · Front Delts
Equipment: Barbell
Difficulty: Intermediate
```

Accordion:

```text id="uiux_84"
How to perform
Common mistakes
Easier variation
Harder variation
Alternatives
History
```

### Bấm How to perform

Mở nội dung:

```text id="uiux_85"
1. Lie down and set shoulder blades.
2. Grip the bar slightly wider than shoulders.
3. Lower with control.
4. Press up without losing tension.
```

### Bấm Common mistakes

```text id="uiux_86"
Flaring elbows too much
Bouncing bar off chest
Losing shoulder position
Lifting hips off bench
```

### Bấm Alternatives

Hiển thị bài thay thế dạng card:

```text id="uiux_87"
Dumbbell Bench Press
Same muscle · Less setup

Machine Chest Press
Beginner friendly

Push-up
No equipment
```

Bấm bài thay thế nếu đang trong Active Workout thì có nút “Replace in this workout”. Nếu xem ngoài buổi tập thì có nút “Add to routine”.

---

# 9. Progress UX chi tiết

## 9.1. Mục tiêu

Progress không chỉ là tổng số. Nó phải trả lời: “Tôi có đang tốt hơn không?”

## 9.2. Layout

```text id="uiux_88"
Header
Time filter
Overview cards
Main chart
PR section
Exercise progress
Body metrics
```

Time filter:

```text id="uiux_89"
7D
30D
90D
All
```

### Bấm filter

Chart morph mượt. Không reload trắng màn hình.

---

## 9.3. Overview cards

4 card:

```text id="uiux_90"
Workouts
24

Volume
124k kg

Sets
381

PRs
8
```

### Bấm Volume card

Main chart đổi sang Volume.

### Bấm Sets card

Main chart đổi sang Sets.

### Bấm PRs card

Scroll xuống PR section.

---

## 9.4. Main chart

Chart nên tối giản:

```text id="uiux_91"
Bar chart cho volume tuần
Line chart cho body weight
Progress ring cho weekly goal
```

Không dùng quá nhiều màu. Cột active trắng. Cột phụ xám. Vàng chỉ dùng nếu cột đó là PR/milestone.

---

## 9.5. PR Section

Mỗi PR card:

```text id="uiux_92"
Bench Press
80kg x 5
Previous: 75kg x 5
+5kg
14 Jun
```

### Bấm PR card

Mở PR detail sheet:

```text id="uiux_93"
Exercise
New record
Previous record
Date
Session link
Set details
```

Có nút “View exercise history”.

---

## 9.6. Exercise Progress

Danh sách bài chính:

```text id="uiux_94"
Bench Press
Squat
Deadlift
Shoulder Press
Row
```

### Bấm một bài

Mở màn hoặc sheet:

```text id="uiux_95"
Exercise history chart
Best set
Estimated 1RM
Recent sessions
All logged sets
```

Đây là thứ làm app gym có chiều sâu thật.

---

# 10. Quest UX chi tiết

## 10.1. Định vị lại Quest

Quest không nên giống game trẻ con. Gọi là **Objectives** cũng được, hoặc vẫn dùng Quest nhưng UI phải trưởng thành.

## 10.2. Layout

```text id="uiux_96"
Level card
Daily objectives
Weekly objectives
Badges
```

## 10.3. Level Card

```text id="uiux_97"
Level 8
Strength Builder
640 / 1000 XP
```

XPBar trắng/xám. Khi gần lên level có glow rất nhẹ.

### Bấm Level Card

Mở sheet:

```text id="uiux_98"
Level system
Current level
XP needed
How to earn XP
Recent XP history
```

---

## 10.4. Quest Card

```text id="uiux_99"
Complete 3 workouts this week
2 / 3
+150 XP
```

Progress bar nhỏ, không màu mè.

### Bấm Quest Card

Mở detail:

```text id="uiux_100"
Quest title
Why it matters
Progress
XP reward
Related action
```

Nếu quest liên quan tập luyện có nút “Go to workout”. Nếu liên quan body weight có nút “Log body weight”.

---

## 10.5. Badge Collection

Badge grid 3 cột.

Badge locked:

```text id="uiux_101"
Opacity 0.35
Icon lock nhỏ
Text muted
```

Badge unlocked:

```text id="uiux_102"
Opacity 1
Border sáng nhẹ
Icon trắng
Ngày unlock nhỏ
```

### Bấm badge

Mở badge detail modal:

```text id="uiux_103"
Badge name
Description
Unlocked date nếu có
Progress nếu chưa unlock
```

Ví dụ chưa unlock:

```text id="uiux_104"
PR Hunter
Unlock by hitting 5 personal records.
3 / 5
```

---

# 11. Profile UX chi tiết

## 11.1. Mục tiêu

Profile là hồ sơ vận động viên cá nhân, không chỉ là setting.

## 11.2. Layout

```text id="uiux_105"
Header
Athlete Hero Card
Quick Stats
Performance chart
Photo memories
Training calendar
Settings entry
```

---

## 11.3. Header

```text id="uiux_106"
Profile
Athlete dashboard
```

Bên phải: icon Settings.

### Bấm Settings

Mở Settings screen.

---

## 11.4. Athlete Hero Card

Nội dung:

```text id="uiux_107"
Avatar
Tên người dùng
Fitness Identity
Level
XP bar
Current goal
```

Ví dụ:

```text id="uiux_108"
Phan
Strength Builder
Level 8
640 / 1000 XP
Goal: Build Muscle
```

### Bấm avatar

Mở bottom sheet:

```text id="uiux_109"
Change avatar
Take photo
Choose from library
Remove photo
Cancel
```

Sau khi chọn ảnh, avatar update ngay, có skeleton hoặc loading nhẹ nếu cần.

### Bấm Fitness Identity

Mở sheet giải thích:

```text id="uiux_110"
Your identity is based on your goal, consistency and training history.
```

---

## 11.5. Quick Stats

3 stats:

```text id="uiux_111"
Total workouts
Streak
Total XP
```

Có thể thêm:

```text id="uiux_112"
Total volume
Best PR
```

Bấm vào từng stats sẽ điều hướng sang Progress đúng section.

---

## 11.6. Performance Chart

Toggle:

```text id="uiux_113"
Volume
Sets
Time
```

### Bấm Volume

Chart hiển thị volume 7 ngày hoặc 30 ngày.

### Bấm Sets

Chart đổi sang số set.

### Bấm Time

Chart đổi sang thời lượng tập.

Animation: chart morph, label count up/down, không biến mất đột ngột.

---

## 11.7. Photo Memories

Horizontal cards:

```text id="uiux_114"
Ảnh workout
Ngày
Tên buổi tập
Volume nhỏ
```

### Bấm ảnh

Mở fullscreen image viewer:

```text id="uiux_115"
Ảnh full màn
Nền đen rgba(0,0,0,0.92)
Ngày tập
Tên workout
Close button
```

Có thể vuốt xuống để đóng.

---

## 11.8. Training Calendar

Calendar tháng là điểm rất hay của Core. Nhưng cần làm tinh tế.

Mỗi ngày:

```text id="uiux_116"
Không tập: nền trong suốt, số ngày xám
Có tập: nền card xám, số ngày trắng, dot nhỏ
Có ảnh: thumbnail ảnh làm nền, overlay đen 45%
Hôm nay: border trắng mờ
Selected: border trắng rõ hơn
```

Không dùng viền vàng quá mạnh cho mọi ngày có ảnh. Chỉ dùng viền sáng nhẹ hoặc vàng rất mỏng nếu muốn nhấn.

### Bấm ngày không có tập

Hiện mini sheet:

```text id="uiux_117"
No workout logged
Log workout
Add body weight
```

### Bấm ngày có tập

Mở workout day detail sheet.

Nội dung:

```text id="uiux_118"
Push Strength
14 Jun 2026

58 min
12,450 kg
18 sets
156 reps

Photo nếu có
Exercise breakdown
```

Exercise breakdown:

```text id="uiux_119"
Bench Press
4 sets
75×8, 75×8, 77.5×6, 77.5×6

Incline DB Press
3 sets
28×10, 28×9, 26×10
```

Nút:

```text id="uiux_120"
View full session
Add note
Close
```

---

# 12. Settings UX chi tiết

Settings không nên rối. Chia nhóm rõ:

```text id="uiux_121"
Account
Training preferences
Notifications
Units
Language
Data
About
```

## 12.1. Training preferences

Bấm vào mở màn chỉnh:

```text id="uiux_122"
Goal
Experience level
Training days
Equipment
Preferred duration
Priority muscles
Limitations / injuries
```

Sau khi đổi, app hỏi:

```text id="uiux_123"
Update your plan?
Apply changes from next week
Regenerate now
Cancel
```

Không tự đổi lịch ngay lập tức vì có thể làm người dùng mất kế hoạch hiện tại.

## 12.2. Notifications

Bật/tắt nhắc lịch:

```text id="uiux_124"
Workout reminders
Rest timer alerts
Weekly review
Streak reminder
```

Bấm Workout reminders:

```text id="uiux_125"
Choose days
Choose time
Reminder tone/vibration nếu hỗ trợ
```

## 12.3. Units

```text id="uiux_126"
Weight: kg / lbs
Height: cm / ft
```

## 12.4. Data

```text id="uiux_127"
Export data
Reset progress
Delete all data
```

Bấm reset/delete phải có confirm 2 bước.

---

# 13. Empty States, Loading States, Error States

App premium không được để màn hình trống hoặc lỗi thô.

## 13.1. Home không có plan

```text id="uiux_128"
No plan yet
Create a personalized training plan in under 2 minutes.

Create plan
```

## 13.2. Progress chưa có dữ liệu

```text id="uiux_129"
No progress yet
Complete your first workout to unlock charts and records.

Start workout
```

## 13.3. Quest chưa có nhiệm vụ

```text id="uiux_130"
Objectives are being prepared
Complete a workout to generate smarter objectives.
```

## 13.4. Exercise library không có kết quả

```text id="uiux_131"
No exercises found
Try a different muscle group or equipment.
```

## 13.5. Loading

Không dùng spinner nếu không cần. Dùng skeleton card:

```text id="uiux_132"
Skeleton card nền #111111
Highlight rgba(255,255,255,0.06)
Animation shimmer rất nhẹ
```

## 13.6. Error

Error phải ngắn:

```text id="uiux_133"
Something went wrong
Try again
```

Có nút Retry.

---

# 14. Animation System cao cấp

## 14.1. Nguyên tắc

```text id="uiux_134"
Không animation quá nhiều
Không bounce mạnh
Không chuyển cảnh giật
Không delay thao tác chính
Mọi press phải phản hồi ngay
Mọi layout change phải có transition
```

## 14.2. Timing

```text id="uiux_135"
Button press: 100-160ms
Card press: 120-180ms
Tab transition: 260-360ms
Bottom sheet: 320-420ms
Page transition: 240-340ms
Chart draw: 600-900ms
```

## 14.3. Easing

```text id="uiux_136"
Premium easing: cubic-bezier(0.22, 1, 0.36, 1)
Apple-like easing: cubic-bezier(0.16, 1, 0.3, 1)
Spring nhẹ: damping cao, bounce thấp
```

## 14.4. Press feedback

Button:

```text id="uiux_137"
Scale 0.97
Opacity giảm nhẹ
Haptic light
Release về scale 1 bằng spring nhẹ
```

Card:

```text id="uiux_138"
Scale 0.985
Border sáng hơn nhẹ
Shadow nén lại
```

## 14.5. Bottom sheet

```text id="uiux_139"
Dim background rgba(0,0,0,0.35)
Blur background nếu có thể
Sheet slide từ dưới lên
Góc trên bo 26-30px
Có drag handle nhỏ
Vuốt xuống để đóng
```

---

# 15. Haptic Feedback

Dùng haptic như chi tiết cao cấp, không rung liên tục.

```text id="uiux_140"
Bấm nút chính: light
Hoàn thành set: medium
Hoàn thành workout: success
PR mới: success nhẹ
Lỗi input: warning
Bấm tab: rất nhẹ hoặc không cần
```

Không dùng haptic cho mọi scroll/toggle nhỏ.

---

# 16. Accessibility và thao tác thực tế

Core là app dùng trong phòng gym, nên cần dễ thao tác khi người dùng đang mệt.

```text id="uiux_141"
Touch target tối thiểu 44x44px
Input set nên cao 44-48px
Nút Complete Set tối thiểu 48px
Contrast chữ cao
Không đặt nút nguy hiểm gần nút chính
Không dùng text quá nhỏ cho số kg/reps
```

Với Active Workout, nên hỗ trợ thao tác một tay. Nút quan trọng nằm gần dưới màn hình, nhưng không bị che bởi gesture bar.

---

# 17. Luồng dữ liệu và UX chống mất dữ liệu

## 17.1. Autosave

Mọi thao tác trong Active Workout phải autosave:

```text id="uiux_142"
Nhập kg
Nhập reps
Check set
Uncheck set
Đổi bài
Skip bài
Ghi note
Thêm ảnh
```

Nếu app bị tắt, mở lại phải hiện:

```text id="uiux_143"
Resume workout?
Push Strength
Started 42 minutes ago

Resume
Discard
```

## 17.2. Lưu ngày local

Không nên chỉ dùng substring ISO. Cần lưu thêm:

```text id="uiux_144"
start_time_utc
local_date
timezone
```

Calendar dùng `local_date` để tránh lệch ngày.

## 17.3. Timer

Timer không chỉ lưu remaining seconds. Cần lưu:

```text id="uiux_145"
timer_started_at
timer_duration
timer_end_at
is_running
```

Khi app quay lại foreground, tính lại remaining bằng thời gian hiện tại.

---

# 18. Component cần cải thiện

## 18.1. FloatingBottomNav

Yêu cầu:

```text id="uiux_146"
Liquid glass thật
Active indicator trượt mượt
Icon active scale nhẹ
Không giật khi đổi tab
Không che content
Tự ẩn ở Active Workout
```

## 18.2. CoreCard

Yêu cầu:

```text id="uiux_147"
Press animation
Border subtle
Shadow nhẹ
Padding nhất quán
Có variant: default, elevated, glass, selected
```

## 18.3. SetInputRow

Yêu cầu:

```text id="uiux_148"
Input lớn
Numeric keyboard
Autosave
Previous set hint
Completed state
Inline validation
Undo state
```

## 18.4. RestTimerWidget

Yêu cầu:

```text id="uiux_149"
Chạy theo timestamp
+30s
-30s
Skip
Haptic khi hết giờ
Compact mode
```

## 18.5. XPBar

Yêu cầu:

```text id="uiux_150"
Không quá vàng
Fill mượt
Label rõ
Không bounce mạnh
```

## 18.6. GlassSurface

Yêu cầu:

```text id="uiux_151"
Blur nhất quán
Border mờ
Highlight mép trên
Fallback nếu Blur không hỗ trợ
```

---

# 19. Thứ tự ưu tiên sửa

## P0: Sửa ngay

```text id="uiux_152"
1. Làm lại Floating Bottom Nav liquid glass
2. Giảm màu vàng, đưa app về đen trắng premium
3. Sửa Active Workout autosave
4. Thêm Resume workout khi có session active
5. Sửa timer theo timestamp
6. Sửa local_date cho calendar
7. Làm lại Finish Workout summary cho premium hơn
```

## P1: Sau khi P0 ổn

```text id="uiux_153"
1. Làm Swap Exercise UX
2. Làm Exercise Detail accordion
3. Làm Profile phân tầng rõ hơn
4. Làm Progress filter 7D / 30D / 90D
5. Làm Quest thành Objectives trưởng thành hơn
6. Thêm empty/loading/error states
```

## P2: Nâng cấp cao cấp

```text id="uiux_154"
1. AI adjustment suggestion
2. Exercise-level analytics
3. Nutrition cơ bản
4. Reminder notification
5. Body metrics + progress photo
6. Weekly review
```

---

# 20. Acceptance Criteria

Core đạt chuẩn UI/UX cao cấp khi:

```text id="uiux_155"
Mở app thấy sạch, sâu, tối, premium
Home trả lời ngay hôm nay tập gì
Bottom nav có liquid glass thật, không khựng
Active Workout nhập set nhanh, không rối
Không mất dữ liệu khi thoát app
Progress cho thấy tiến bộ thật
Quest tạo động lực nhưng không trẻ con
Profile giống hồ sơ vận động viên cá nhân
Ảnh workout trong calendar hiển thị đẹp và không lag
Animation mềm, ít, có trọng lượng
Màu vàng được tiết chế
Không có màn trống, lỗi thô hoặc chuyển cảnh giật
```

---

# 21. Prompt ngắn để giao cho AI code

Hãy cải thiện UI/UX ứng dụng Core theo định vị premium training operating system. App phải giữ dark mode đen trắng tối giản, sang, sâu, mượt, ít màu. Giảm sử dụng màu vàng, chỉ dùng như micro-accent cho PR, milestone hoặc badge unlock. Làm lại Floating Bottom Navigation thành liquid glass thật với blur mạnh, border mờ, highlight mép trên, shadow mềm, active indicator trượt mượt không giật.

Cải thiện Home để người dùng thấy ngay hôm nay tập gì, có card bài tập chính, nút Start Workout lớn, weekly stats gọn, daily objective và recovery note. Bấm Start Workout phải tạo hoặc resume workout session, ẩn bottom nav và chuyển sang Active Workout mượt.

Cải thiện Plan với calendar strip 7 ngày, routine detail rõ ràng, bấm ngày đổi routine mượt, bấm exercise mở detail, swipe trái để swap/remove, bấm swap mở bottom sheet chọn lý do và bài thay thế.

Cải thiện Active Workout thành màn thao tác nhanh: top bar có X, tên buổi tập, thời gian; progress bar; exercise card; set table có input kg/reps lớn; check set autosave ngay; rest timer có +30s, -30s, skip; khi bấm X phải có Save and exit, Discard, Cancel; khi finish phải có summary premium với thời gian, volume, sets, reps, PR, XP và tùy chọn thêm ảnh.

Cải thiện Exercise Detail với media, muscle chips, technique, mistakes, variations, alternatives và history dạng accordion. Cải thiện Progress với filter 7D/30D/90D/All, overview cards, chart mượt, PR section, exercise-level history. Cải thiện Quest thành Objectives trưởng thành, có level, XP, daily/weekly objectives, badge grid tối giản. Cải thiện Profile thành Athlete Dashboard gồm identity, quick stats, performance chart, photo memories, training calendar và settings.

Tất cả press phải có phản hồi ngay, animation êm, không bounce mạnh, không confetti nhiều màu, không chuyển cảnh giật. Thêm empty states, loading skeleton, error states, autosave trong Active Workout, resume workout, local_date cho calendar và timer dựa trên timestamp.

</USER_REQUEST>
<ADDITIONAL_METADATA>
The current local time is: 2026-06-14T21:19:57+07:00.
</ADDITIONAL_METADATA>
<USER_SETTINGS_CHANGE>
The user changed setting `Model Selection` from Gemini 3.5 Flash (High) to Claude Opus 4.6 (Thinking). No need to comment on this change if the user doesn't ask about it. If reporting what model you are, please use a human readable name instead of the exact string.
</USER_SETTINGS_CHANGE>