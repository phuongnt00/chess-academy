/**
 * 6 cấp độ AI dựa trên Stockfish.
 * - skill: tham số "Skill Level" của Stockfish (0–20)
 * - depth: giới hạn độ sâu tìm kiếm
 * - randomness: xác suất chọn ngẫu nhiên trong các nước "chấp nhận được" (MultiPV),
 *   giúp cấp thấp chơi giống người mới học hơn.
 * - elo: mức Elo ước lượng, dùng để tính điểm Elo khi người chơi thắng/thua.
 */
export interface AiLevel {
  id: number;
  name: string;
  description: string;
  skill: number;
  depth: number;
  multipv: number;
  /** Ngưỡng centipawn: chỉ chọn ngẫu nhiên trong các nước mất ≤ giá trị này so với nước tốt nhất. */
  maxLoss: number;
  randomness: number;
  defaultMoveTime: number;
  elo: number;
}

export const AI_LEVELS: AiLevel[] = [
  { id: 1, name: 'Beginner', description: 'Hay bỏ sót quân, phù hợp người mới biết luật.', skill: 0, depth: 1, multipv: 5, maxLoss: 600, randomness: 0.6, defaultMoveTime: 300, elo: 500 },
  { id: 2, name: 'Easy', description: 'Biết bắt quân hở, nhưng tính toán ngắn.', skill: 3, depth: 3, multipv: 4, maxLoss: 250, randomness: 0.4, defaultMoveTime: 400, elo: 900 },
  { id: 3, name: 'Intermediate', description: 'Chơi ổn định, thỉnh thoảng sai lầm.', skill: 8, depth: 6, multipv: 3, maxLoss: 90, randomness: 0.25, defaultMoveTime: 600, elo: 1300 },
  { id: 4, name: 'Advanced', description: 'Chiến thuật tốt, khó bị lừa.', skill: 13, depth: 10, multipv: 1, maxLoss: 0, randomness: 0, defaultMoveTime: 800, elo: 1700 },
  { id: 5, name: 'Expert', description: 'Rất mạnh, hiếm khi mắc lỗi.', skill: 17, depth: 14, multipv: 1, maxLoss: 0, randomness: 0, defaultMoveTime: 1200, elo: 2100 },
  { id: 6, name: 'Master', description: 'Stockfish toàn lực trong thời gian cho phép.', skill: 20, depth: 22, multipv: 1, maxLoss: 0, randomness: 0, defaultMoveTime: 2000, elo: 2600 },
];
