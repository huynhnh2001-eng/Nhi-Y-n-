# Thương Nhân Ngọc

Game sưu tầm ngọc chơi trên điện thoại (web). Bản này: chơi với máy, tính Elo, lưu trên máy người chơi.

## Chạy thử

```bash
npm install
npm run dev
```

```bash
npm test
```

## Luật chính

- Mỗi lượt chọn 1 việc: lấy 3 ngọc khác màu, lấy 2 ngọc cùng màu (kho còn từ 4 viên), giữ chỗ 1 thẻ (+1 vàng nếu còn), hoặc mua 1 thẻ.
- Thẻ đã mua giảm giá vĩnh viễn 1 ngọc màu đó. Đủ thẻ theo yêu cầu thì Quý tộc tới thăm (+3 điểm).
- Giữ tối đa 10 ngọc và 3 thẻ giữ chỗ. Ai đạt 15 điểm thì chơi nốt vòng, điểm cao nhất thắng (bằng điểm: ít thẻ hơn thắng).
- Số Quý tộc = số người + 1. Ngọc mỗi màu: 2 người 4 · 3 người 5 · 4 người 7; vàng 5.
- Hết giờ lượt: tự lấy 3 ngọc khác màu (không được thì 2 cùng màu, không thì bỏ lượt), quá 10 ngọc thì tự trả viên nhiều nhất.

## Cấu trúc

- `src/game/` luật chơi (`engine.js`), bộ bài (`cards.js`), máy (`bot.js`), Elo (`elo.js`) và test.
- `src/ui/` màn hình: bàn chơi (`Game.jsx`), sảnh, cài đặt, kết quả (`Screens.jsx`), hình vẽ SVG (`Art.jsx`).

## Đăng lên Vercel

1. Vào vercel.com → Add New → Project → Import repo này.
2. Root Directory: `thuong-nhan-ngoc`. Framework: Vite (tự nhận). Build: `npm run build`, Output: `dist`.
3. Deploy. Mỗi lần đẩy code lên nhánh đã chọn, Vercel tự build lại.

## Chưa có

- Chơi online theo mã bàn (cần một dịch vụ realtime như Supabase; màn hình đã có, đang ghi "sắp ra mắt").

## Chơi online (Supabase)

1. Tạo project miễn phí ở https://supabase.com.
2. Vào **SQL Editor**, dán nội dung `supabase/schema.sql` rồi bấm **Run**.
3. Vào **Project Settings → API**, lấy **Project URL** và khoá **anon public**.
4. Trên Vercel: project → **Settings → Environment Variables**, thêm
   `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`, rồi **Redeploy**.

Thử online khi chưa có máy chủ: mở `/?net=local` ở 2 tab cùng trình duyệt.
