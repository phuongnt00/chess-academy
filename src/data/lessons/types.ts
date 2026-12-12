/**
 * Cấu trúc dữ liệu bài học. Thêm bài mới chỉ cần thêm object vào file cấp độ tương ứng;
 * chạy `npm run validate:content` để kiểm tra mọi FEN/nước đi bằng chess.js.
 */

export type LevelId = 'beginner' | 'intermediate' | 'advanced';

export type SkillKey = 'rules' | 'tactics' | 'strategy' | 'openings' | 'endgames' | 'calculation';

/** [từ, đến, màu?] */
export type ArrowSpec = [string, string, string?];

export interface InfoStep {
  type: 'info';
  title?: string;
  text: string;
  fen?: string;
  arrows?: ArrowSpec[];
  highlights?: string[];
  /** Hiện các ô quân ở ô này có thể đi tới (chấm động). */
  showMovesFrom?: string;
  orientation?: 'white' | 'black';
}

export interface DemoStep {
  type: 'demo';
  title?: string;
  text: string;
  fen: string;
  /** Các nước SAN được tự động trình diễn. */
  moves: string[];
  /** Chú thích cho từng nước (cùng độ dài với moves, có thể để trống phần tử). */
  captions?: string[];
  /** Chế độ "di chuyển tự do": chỉ một bên đi liên tục (minh họa cách quân di chuyển). */
  free?: boolean;
  orientation?: 'white' | 'black';
}

export type Goal =
  /** Một trong các nước SAN được chấp nhận. `wrong` giải thích riêng cho nước sai cụ thể. */
  | { kind: 'moves'; accept: string[]; wrong?: Record<string, string> }
  /**
   * Chuỗi nước: người học đi nước chẵn (0,2,4…), máy đáp nước lẻ.
   * Có thể khai báo nhiều đường giải đúng; nước cuối là chiếu hết thì mọi nước chiếu hết đều được chấp nhận.
   */
  | { kind: 'line'; lines: string[][]; wrong?: Record<string, string> }
  /** Bất kỳ nước chiếu hết nào. */
  | { kind: 'mate' }
  /** Bắt hết quân đối phương (trừ Vua) – thường dùng với free: true. */
  | { kind: 'capture-all'; maxMoves?: number }
  /** Đưa quân đến một ô (free mode). */
  | { kind: 'reach'; square: string; maxMoves?: number }
  | { kind: 'castle'; side?: 'k' | 'q' }
  | { kind: 'promote'; piece?: 'q' | 'r' | 'b' | 'n' }
  | { kind: 'en-passant' }
  /** Stockfish kiểm tra: chấp nhận mọi nước mất ≤ maxLoss centipawn so với nước tốt nhất. */
  | { kind: 'engine'; maxLoss: number };

export interface TaskStep {
  type: 'task';
  title?: string;
  text: string;
  fen: string;
  goal: Goal;
  free?: boolean;
  hint?: string;
  /** Giải thích hiển thị khi làm đúng. */
  success: string;
  orientation?: 'white' | 'black';
  arrows?: ArrowSpec[];
  highlights?: string[];
}

export interface QuizStep {
  type: 'quiz';
  title?: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  fen?: string;
  arrows?: ArrowSpec[];
  highlights?: string[];
  orientation?: 'white' | 'black';
}

export type Step = InfoStep | DemoStep | TaskStep | QuizStep;

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  skill: SkillKey;
  exam?: boolean;
  steps: Step[];
}

export interface Chapter {
  id: string;
  level: LevelId;
  title: string;
  description: string;
  lessons: Lesson[];
}

export const LEVEL_META: Record<LevelId, { name: string; vi: string; color: string; description: string }> = {
  beginner: { name: 'Beginner', vi: 'Nhập môn', color: '#2b7550', description: 'Luật chơi, cách đi của từng quân, chiếu hết và các nước đặc biệt.' },
  intermediate: { name: 'Intermediate', vi: 'Trung cấp', color: '#a8743a', description: 'Nguyên tắc khai cuộc, chiến thuật cơ bản, chơi theo vị trí và tàn cuộc cơ bản.' },
  advanced: { name: 'Advanced', vi: 'Nâng cao', color: '#123a28', description: 'Hệ thống khai cuộc, chiến thuật nâng cao, kế hoạch trung cuộc, lý thuyết tàn cuộc và tính toán.' },
};

export const SKILL_META: Record<SkillKey, { name: string; icon: string }> = {
  rules: { name: 'Luật & cơ bản', icon: '♙' },
  tactics: { name: 'Chiến thuật', icon: '⚔' },
  strategy: { name: 'Chiến lược', icon: '♜' },
  openings: { name: 'Khai cuộc', icon: '♘' },
  endgames: { name: 'Tàn cuộc', icon: '♚' },
  calculation: { name: 'Tính toán', icon: '∑' },
};
