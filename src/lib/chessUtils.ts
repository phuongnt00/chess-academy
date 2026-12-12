import { Chess, type Move, type Square, type PieceSymbol, type Color } from 'chess.js';

export const PIECE_VALUES: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export const PIECE_NAMES_VI: Record<PieceSymbol, string> = {
  p: 'Tốt',
  n: 'Mã',
  b: 'Tượng',
  r: 'Xe',
  q: 'Hậu',
  k: 'Vua',
};

export function colorName(c: Color): string {
  return c === 'w' ? 'Trắng' : 'Đen';
}

export function parseUci(uci: string): { from: Square; to: Square; promotion?: PieceSymbol } {
  return {
    from: uci.slice(0, 2) as Square,
    to: uci.slice(2, 4) as Square,
    promotion: (uci[4] as PieceSymbol) || undefined,
  };
}

export function moveToUci(m: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`;
}

/** Thực hiện nước UCI trên bản sao, trả về Move hoặc null nếu không hợp lệ. */
export function tryUci(chess: Chess, uci: string): Move | null {
  try {
    return chess.move(parseUci(uci));
  } catch {
    return null;
  }
}

/** Chuyển biến UCI sang SAN (dừng ở nước không hợp lệ đầu tiên). */
export function uciLineToSan(fen: string, uciMoves: string[], max = 99): string[] {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const u of uciMoves.slice(0, max)) {
    const m = tryUci(c, u);
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

/** Định dạng biến kèm số nước: "12. Nf3 Nc6 13. d4" */
export function formatLine(fen: string, sanMoves: string[]): string {
  const parts = fen.split(' ');
  let moveNo = Number(parts[5] || 1);
  let white = parts[1] === 'w';
  const out: string[] = [];
  sanMoves.forEach((san, i) => {
    if (white) out.push(`${moveNo}. ${san}`);
    else out.push(i === 0 ? `${moveNo}… ${san}` : san);
    if (!white) moveNo++;
    white = !white;
  });
  return out.join(' ');
}

/** Chênh lệch vật chất (Trắng − Đen) theo giá trị quân. */
export function materialBalance(chess: Chess): number {
  let sum = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      sum += (sq.color === 'w' ? 1 : -1) * PIECE_VALUES[sq.type];
    }
  }
  return sum;
}

export function findKing(chess: Chess, color: Color): Square | null {
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.type === 'k' && sq.color === color) return sq.square;
    }
  }
  return null;
}

/** Danh sách quân đã bị bắt, theo màu của quân bị bắt. */
export function capturedPieces(history: Move[]): { w: PieceSymbol[]; b: PieceSymbol[] } {
  const out = { w: [] as PieceSymbol[], b: [] as PieceSymbol[] };
  for (const m of history) {
    if (m.captured) out[m.color === 'w' ? 'b' : 'w'].push(m.captured);
  }
  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
  out.w.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  out.b.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return out;
}

/** Đặt lượt đi trong FEN (dùng cho bài tập "di chuyển tự do" một màu). */
export function withTurn(fen: string, turn: Color): string {
  const p = fen.split(' ');
  p[1] = turn;
  p[3] = '-';
  return p.join(' ');
}

export type GameEnd =
  | { over: false }
  | { over: true; result: '1-0' | '0-1' | '1/2-1/2'; reason: string };

export function gameEndState(chess: Chess): GameEnd {
  if (chess.isCheckmate()) {
    return { over: true, result: chess.turn() === 'w' ? '0-1' : '1-0', reason: 'Chiếu hết' };
  }
  if (chess.isStalemate()) return { over: true, result: '1/2-1/2', reason: 'Hết nước đi (stalemate)' };
  if (chess.isInsufficientMaterial()) return { over: true, result: '1/2-1/2', reason: 'Không đủ quân để chiếu hết' };
  if (chess.isThreefoldRepetition()) return { over: true, result: '1/2-1/2', reason: 'Lặp lại thế cờ 3 lần' };
  if (chess.isDrawByFiftyMoves()) return { over: true, result: '1/2-1/2', reason: 'Luật 50 nước' };
  return { over: false };
}

/** Xây dựng lại đối tượng Chess từ FEN gốc + danh sách nước SAN/UCI. */
export function replay(startFen: string, moves: string[]): Chess {
  const c = new Chess(startFen);
  for (const mv of moves) {
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(mv)) {
      if (!tryUci(c, mv)) break;
    } else {
      try {
        c.move(mv);
      } catch {
        break;
      }
    }
  }
  return c;
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function sameSquareSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}
