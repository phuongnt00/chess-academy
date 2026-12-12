/**
 * Kho puzzle. Dữ liệu được sinh bởi `node scripts/buildPuzzles.mjs` từ scripts/puzzleSeeds.mjs:
 * mỗi đường giải được Stockfish dựng và kiểm tra. Thêm puzzle mới: thêm seed rồi chạy lại script.
 */
import raw from './puzzles.data.json';

export type PuzzleTheme =
  | 'mateIn1' | 'mateIn2' | 'mateIn3' | 'mateIn4'
  | 'fork' | 'pin' | 'skewer' | 'discoveredAttack' | 'decoy' | 'removeDefender'
  | 'endgame' | 'opposition' | 'pawnBreakthrough' | 'lucena' | 'philidor';

export interface Puzzle {
  id: string;
  fen: string;
  /** Nước giải dạng UCI. Nước chẵn (0,2,…) là của người giải, nước lẻ là đối phương đáp. */
  moves: string[];
  rating: number;
  themes: PuzzleTheme[];
  title: string;
  explanation: string;
}

export const PUZZLES: Puzzle[] = (raw as Array<Puzzle & { notes?: string[] }>).map(({ notes: _n, ...p }) => p);

export const THEME_META: Record<string, { name: string; description: string }> = {
  mateIn1: { name: 'Chiếu hết 1 nước', description: 'Tìm nước chiếu hết ngay lập tức.' },
  mateIn2: { name: 'Chiếu hết 2 nước', description: 'Chuỗi 2 nước ép buộc dẫn tới chiếu hết.' },
  mateIn3: { name: 'Chiếu hết 3 nước', description: 'Tính toán sâu hơn: 3 nước đến chiếu hết.' },
  mateIn4: { name: 'Chiếu hết 4 nước', description: 'Kỹ thuật phối hợp quân để chiếu hết.' },
  fork: { name: 'Chĩa đôi', description: 'Một quân tấn công hai mục tiêu.' },
  pin: { name: 'Ghim', description: 'Khai thác quân bị ghim.' },
  skewer: { name: 'Xiên', description: 'Tấn công quân giá trị cao để lộ quân phía sau.' },
  discoveredAttack: { name: 'Tấn công mở', description: 'Di chuyển một quân để mở đường cho quân khác.' },
  decoy: { name: 'Dụ quân', description: 'Thí quân kéo đối phương vào ô bất lợi.' },
  removeDefender: { name: 'Loại bỏ phòng thủ', description: 'Tiêu diệt quân đang bảo vệ điểm then chốt.' },
  endgame: { name: 'Tàn cuộc', description: 'Kỹ thuật tàn cuộc.' },
  opposition: { name: 'Đối mặt', description: 'Thế đối mặt của hai Vua.' },
  pawnBreakthrough: { name: 'Đột phá Tốt', description: 'Thí Tốt để tạo Tốt thông.' },
  lucena: { name: 'Lucena', description: 'Xây cầu trong tàn cuộc Xe.' },
  philidor: { name: 'Philidor', description: 'Phòng thủ hàng 3.' },
};

export const PUZZLE_CATEGORIES: { id: string; name: string; filter: (p: Puzzle) => boolean }[] = [
  { id: 'all', name: 'Tất cả', filter: () => true },
  { id: 'mateIn1', name: 'Mate in 1', filter: (p) => p.themes.includes('mateIn1') },
  { id: 'mateIn2', name: 'Mate in 2', filter: (p) => p.themes.includes('mateIn2') },
  { id: 'mateIn3', name: 'Mate in 3+', filter: (p) => p.themes.includes('mateIn3') || p.themes.includes('mateIn4') },
  { id: 'tactics', name: 'Chiến thuật', filter: (p) => p.themes.some((t) => ['fork', 'pin', 'skewer', 'discoveredAttack', 'decoy', 'removeDefender'].includes(t)) },
  { id: 'endgame', name: 'Tàn cuộc', filter: (p) => p.themes.includes('endgame') },
];

/** Puzzle hằng ngày: cố định theo ngày (giống nhau với mọi người dùng trong cùng ngày). */
export function dailyPuzzle(date = new Date()): Puzzle {
  const key = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  let h = key;
  h = ((h >>> 16) ^ h) * 0x45d9f3b;
  h = ((h >>> 16) ^ h) * 0x45d9f3b;
  h = (h >>> 16) ^ h;
  const pool = PUZZLES.filter((p) => p.rating >= 900);
  return pool[Math.abs(h) % pool.length];
}

/** Chọn puzzle gần rating người chơi nhất, ưu tiên bài chưa giải. */
export function nextPuzzleFor(rating: number, solved: Set<string>, category = 'all', excludeId?: string): Puzzle | null {
  const cat = PUZZLE_CATEGORIES.find((c) => c.id === category) ?? PUZZLE_CATEGORIES[0];
  const pool = PUZZLES.filter((p) => cat.filter(p) && p.id !== excludeId);
  if (!pool.length) return null;
  const unsolved = pool.filter((p) => !solved.has(p.id));
  const list = unsolved.length ? unsolved : pool;
  return [...list].sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating))[0];
}
