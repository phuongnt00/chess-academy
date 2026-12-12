import { Chess } from 'chess.js';

/** Tạo FEN sau một chuỗi nước SAN từ thế cờ ban đầu (giúp dữ liệu bài học không bị sai FEN). */
export function fenAfter(moves: string, start?: string): string {
  const c = new Chess(start);
  for (const m of moves.trim().split(/\s+/).filter(Boolean)) c.move(m);
  return c.fen();
}

export const START_POS = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function sanList(moves: string): string[] {
  return moves.trim().split(/\s+/).filter(Boolean);
}
