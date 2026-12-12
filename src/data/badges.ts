import type { UserData } from '../state/types';
import { ALL_CHAPTERS } from './lessons';
import { computeStreak, longestStreak } from '../lib/rating';

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  check: (d: UserData) => boolean;
}

const levelDone = (d: UserData, level: string) =>
  ALL_CHAPTERS.filter((c) => c.level === level).every((c) => c.lessons.every((l) => d.lessons[l.id]?.completed));

const solvedCount = (d: UserData) => new Set(d.puzzleAttempts.filter((a) => a.solved).map((a) => a.id)).size;

const activeDays = (d: UserData) => Object.keys(d.studySeconds).filter((k) => d.studySeconds[k] >= 60);

export const BADGES: Badge[] = [
  { id: 'first-lesson', name: 'Bước đầu tiên', description: 'Hoàn thành bài học đầu tiên', icon: '🎓', check: (d) => Object.values(d.lessons).some((l) => l.completed) },
  { id: 'exam-ace', name: 'Điểm tuyệt đối', description: 'Đạt 100% một bài kiểm tra chương', icon: '💯', check: (d) => ALL_CHAPTERS.some((c) => c.lessons.some((l) => l.exam && (d.lessons[l.id]?.bestScore ?? 0) >= 100)) },
  { id: 'beginner-grad', name: 'Tốt nghiệp Nhập môn', description: 'Hoàn thành toàn bộ cấp Beginner', icon: '♙', check: (d) => levelDone(d, 'beginner') },
  { id: 'intermediate-grad', name: 'Kỳ thủ Trung cấp', description: 'Hoàn thành toàn bộ cấp Intermediate', icon: '♘', check: (d) => levelDone(d, 'intermediate') },
  { id: 'advanced-grad', name: 'Bậc thầy học thuật', description: 'Hoàn thành toàn bộ cấp Advanced', icon: '♛', check: (d) => levelDone(d, 'advanced') },
  { id: 'first-win', name: 'Chiến thắng đầu tiên', description: 'Thắng một ván trước AI', icon: '🏆', check: (d) => d.games.some((g) => g.outcome === 'win') },
  { id: 'beat-3', name: 'Vượt ải Intermediate', description: 'Thắng AI cấp 3 trở lên', icon: '⚔️', check: (d) => d.games.some((g) => g.outcome === 'win' && (g.aiLevel ?? 0) >= 3) },
  { id: 'beat-5', name: 'Hạ gục Expert', description: 'Thắng AI cấp 5 trở lên', icon: '🔥', check: (d) => d.games.some((g) => g.outcome === 'win' && (g.aiLevel ?? 0) >= 5) },
  { id: 'games-10', name: 'Chiến binh', description: 'Chơi 10 ván cờ', icon: '♜', check: (d) => d.games.length >= 10 },
  { id: 'puzzles-10', name: 'Thợ săn chiến thuật', description: 'Giải đúng 10 puzzle khác nhau', icon: '🧩', check: (d) => solvedCount(d) >= 10 },
  { id: 'puzzles-25', name: 'Chuyên gia puzzle', description: 'Giải đúng 25 puzzle khác nhau', icon: '🧠', check: (d) => solvedCount(d) >= 25 },
  { id: 'puzzle-1400', name: 'Puzzle 1400+', description: 'Đạt rating puzzle 1400', icon: '📈', check: (d) => d.puzzleRating >= 1400 },
  { id: 'daily-3', name: 'Thói quen tốt', description: 'Giải Daily Puzzle 3 ngày', icon: '📅', check: (d) => Object.values(d.dailySolved).filter(Boolean).length >= 3 },
  { id: 'streak-3', name: 'Chuỗi 3 ngày', description: 'Học 3 ngày liên tiếp', icon: '🔥', check: (d) => longestStreak(activeDays(d)) >= 3 || computeStreak(activeDays(d)) >= 3 },
  { id: 'streak-7', name: 'Chuỗi 7 ngày', description: 'Học 7 ngày liên tiếp', icon: '⭐', check: (d) => longestStreak(activeDays(d)) >= 7 },
  { id: 'opening-5', name: 'Nhà khai cuộc', description: 'Luyện thuần thục 5 khai cuộc (không sai nước nào)', icon: '📖', check: (d) => Object.values(d.openings).filter((o) => o.perfect > 0).length >= 5 },
  { id: 'analyst', name: 'Nhà phân tích', description: 'Phân tích 5 ván cờ bằng Stockfish', icon: '🔍', check: (d) => d.analysesRun >= 5 },
  { id: 'accuracy-90', name: 'Chính xác như máy', description: 'Đạt độ chính xác ≥ 90% trong một ván với AI', icon: '🎯', check: (d) => d.games.some((g) => g.accuracy && g.accuracy[g.playerColor] >= 90 && g.sans.length >= 20) },
];
