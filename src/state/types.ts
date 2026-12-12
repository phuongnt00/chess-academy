import type { SkillKey } from '../data/lessons/types';

export type BoardTheme = 'green' | 'wood' | 'walnut' | 'slate' | 'marble';
export type PieceSet = 'classic' | 'glyph' | 'outline';

export interface Settings {
  boardTheme: BoardTheme;
  pieceSet: PieceSet;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  animationMs: number;
  sound: boolean;
}

export interface LessonProgress {
  step: number;
  completed: boolean;
  /** Điểm % lần làm gần nhất (đúng ngay lần đầu / tổng câu hỏi+bài tập) */
  score?: number;
  bestScore?: number;
  attempts: number;
  updatedAt: number;
}

export interface GameRecord {
  id: string;
  date: number;
  mode: 'ai' | 'local';
  aiLevel?: number;
  playerColor: 'w' | 'b';
  result: '1-0' | '0-1' | '1/2-1/2' | '*';
  /** win/loss/draw theo góc nhìn người chơi (chỉ với mode ai) */
  outcome?: 'win' | 'loss' | 'draw';
  reason: string;
  pgn: string;
  sans: string[];
  startFen: string;
  timeControl?: string;
  accuracy?: { w: number; b: number };
  ratingAfter?: number;
}

export interface PuzzleAttempt {
  id: string;
  date: number;
  solved: boolean;
  ratingBefore: number;
  ratingAfter: number;
  themes: string[];
}

export interface RatingPoint {
  date: number;
  kind: 'play' | 'puzzle';
  rating: number;
}

export interface UserData {
  version: 1;
  displayName: string;
  settings: Settings;
  lessons: Record<string, LessonProgress>;
  lastLessonId?: string;
  playRating: number;
  puzzleRating: number;
  skills: Record<SkillKey, number>;
  games: GameRecord[];
  puzzleAttempts: PuzzleAttempt[];
  dailySolved: Record<string, boolean>;
  openings: Record<string, { practiced: number; perfect: number; lastAt: number }>;
  analysesRun: number;
  /** số giây học theo ngày (YYYY-MM-DD) */
  studySeconds: Record<string, number>;
  ratingHistory: RatingPoint[];
  badges: Record<string, number>;
  updatedAt: number;
}

export const DEFAULT_SETTINGS: Settings = {
  boardTheme: 'green',
  pieceSet: 'classic',
  showCoordinates: true,
  showLegalMoves: true,
  animationMs: 200,
  sound: true,
};

export function defaultUserData(): UserData {
  return {
    version: 1,
    displayName: 'Kỳ thủ',
    settings: { ...DEFAULT_SETTINGS },
    lessons: {},
    playRating: 800,
    puzzleRating: 1000,
    skills: { rules: 800, tactics: 1000, strategy: 1000, openings: 1000, endgames: 1000, calculation: 1000 },
    games: [],
    puzzleAttempts: [],
    dailySolved: {},
    openings: {},
    analysesRun: 0,
    studySeconds: {},
    ratingHistory: [],
    badges: {},
    updatedAt: Date.now(),
  };
}

/** Hợp nhất dữ liệu cũ/thiếu trường với mặc định (an toàn khi nâng cấp phiên bản). */
export function normalizeUserData(d: Partial<UserData> | null | undefined): UserData {
  const base = defaultUserData();
  if (!d) return base;
  return {
    ...base,
    ...d,
    settings: { ...base.settings, ...(d.settings ?? {}) },
    skills: { ...base.skills, ...(d.skills ?? {}) },
    lessons: d.lessons ?? {},
    games: d.games ?? [],
    puzzleAttempts: d.puzzleAttempts ?? [],
    dailySolved: d.dailySolved ?? {},
    openings: d.openings ?? {},
    studySeconds: d.studySeconds ?? {},
    ratingHistory: d.ratingHistory ?? [],
    badges: d.badges ?? {},
    version: 1,
  };
}
