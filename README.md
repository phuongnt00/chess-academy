# ♞ Chess Academy

Nền tảng học và chơi cờ vua: lộ trình bài học 3 cấp độ, đấu với Stockfish, puzzle có rating, thư viện khai cuộc và phân tích ván đấu bằng engine thật.

**Công nghệ:** React 18 + TypeScript · Tailwind CSS · chess.js · react-chessboard · Stockfish 18 (WASM, chạy trong trình duyệt) · Supabase (tùy chọn) · Vite · Vercel.

## Chạy nhanh

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # bản production trong dist/
```

Không cấu hình gì thêm thì ứng dụng chạy ở **chế độ cục bộ**: tiến độ lưu trong `localStorage`.

## Đồng bộ tài khoản với Supabase

1. Tạo project trên supabase.com, bật Email provider (Authentication → Providers).
2. Mở SQL Editor, chạy `supabase/schema.sql` (tạo bảng `user_progress`, `games` + Row Level Security).
3. Tạo file `.env`:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
4. Vào **Settings** trong app → Đăng nhập / Tạo tài khoản. Lần đầu đăng nhập, tiến độ khách được chuyển vào tài khoản; sau đó đồng bộ tự động (debounce 1.2 s), mỗi ván đấu được ghi vào bảng `games`.

## Triển khai Vercel

Import repo → Framework: Vite → thêm 2 biến môi trường Supabase (nếu dùng) → Deploy. Ứng dụng dùng `HashRouter` và `base: './'` nên chạy được trên mọi hosting tĩnh, không cần rewrite. File engine trong `public/stockfish/` được cache lâu dài qua `vercel.json`.

## Cấu trúc

```
src/
  lib/engine.ts        Wrapper UCI cho Stockfish trong Web Worker (hàng đợi, MultiPV, Skill Level, hủy lệnh)
  lib/analysis.ts      Phân tích ván: win%, phân loại nước, accuracy, centipawn loss, sinh giải thích
  lib/chessUtils.ts    Tiện ích cờ (UCI↔SAN, vật chất, trạng thái kết thúc…)
  lib/rating.ts        Elo, chuỗi ngày học
  data/lessons/        Bài học có cấu trúc: beginner.ts / intermediate.ts / advanced.ts (+ types.ts)
  data/puzzles.ts      Kho puzzle (sinh từ scripts/puzzleSeeds.mjs bởi Stockfish)
  data/openings.ts     17 khai cuộc có chú thích từng nước
  data/aiLevels.ts     6 cấp độ AI
  data/badges.ts       Huy hiệu & điều kiện đạt
  state/               UserData, ProgressContext (lưu cục bộ + Supabase)
  components/          Board, EvalBar, EvalGraph, MoveList, Charts, Layout…
  pages/               Dashboard, Learn, LessonPlayer, Play, Puzzles, Openings, Analysis, Progress, Settings
scripts/
  validateContent.ts   Kiểm định MỌI FEN/nước đi/lời giải bằng chess.js + Stockfish
  testRules.ts         33 kiểm thử luật: nhập thành, en passant, phong cấp, hết nước, lặp 3 lần, 50 nước…
  buildPuzzles.mjs     Dựng đường giải puzzle bằng Stockfish, cảnh báo lời giải không duy nhất
supabase/schema.sql
```

## Mở rộng nội dung

- **Thêm bài học:** thêm object `Lesson` vào chương tương ứng trong `src/data/lessons/*.ts`. Các loại bước: `info`, `demo` (tự trình diễn nước đi), `quiz`, `task`. Mục tiêu bài tập (`goal`): `moves`, `line` (nhiều nước, máy đáp), `mate`, `capture-all`, `castle`, `promote`, `en-passant`, `engine` (Stockfish chấm điểm). Dùng `fenAfter('e4 e5 Nf3')` để tạo FEN không sai sót.
- **Thêm puzzle:** thêm seed vào `scripts/puzzleSeeds.mjs`, chạy `node scripts/buildPuzzles.mjs`.
- **Kiểm tra:** `npm run validate:content` (thêm `-- --no-engine` để chạy nhanh) và `npm run test:rules`.

## Ghi chú kỹ thuật

- Phân loại nước theo mức giảm xác suất thắng (công thức Lichess): Xuất sắc < 2%, Tốt < 5%, Thiếu chính xác < 10%, Sai lầm < 20%, Sai lầm nghiêm trọng ≥ 20%. Accuracy từng nước = 103.1668·e^(−0.04354·Δ) − 3.1669.
- Puzzle: nếu người giải đi nước khác lời giải, Stockfish kiểm tra nước đó có thắng ngang (giữ chiếu hết, hoặc mất ≤ 60cp) – nếu có thì chấp nhận và tiếp tục theo engine.
- AI cấp thấp: Stockfish Skill Level + chọn ngẫu nhiên trong các nước MultiPV mất ≤ ngưỡng centipawn, để chơi giống người hơn. Elo AI là giá trị ước lượng dùng cho tính điểm.
- Stockfish.js là GPLv3 (xem `public/stockfish/LICENSE-GPL3.txt`); khi phát hành công khai cần tuân thủ giấy phép này.
