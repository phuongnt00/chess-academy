/**
 * Phân tích ván đấu bằng Stockfish thật.
 * - Mỗi thế cờ được engine đánh giá; không có số liệu giả lập.
 * - Phân loại nước đi theo mức giảm "xác suất thắng" (công thức Lichess),
 *   độ chính xác từng nước theo công thức Lichess.
 * - Lời giải thích được sinh ra từ dữ liệu engine + phân tích vật chất/chiếu hết.
 */
import { Chess, type Move } from 'chess.js';
import { getAnalysisEngine, type EngineLine } from './engine';
import { formatLine, materialBalance, PIECE_NAMES_VI, tryUci, uciLineToSan } from './chessUtils';

export type MoveClass = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'forced';

export const CLASS_META: Record<MoveClass, { label: string; color: string; symbol: string }> = {
  best: { label: 'Tốt nhất', color: '#1f8a4c', symbol: '★' },
  excellent: { label: 'Xuất sắc', color: '#3aa35f', symbol: '!' },
  good: { label: 'Tốt', color: '#7aa860', symbol: '✓' },
  forced: { label: 'Bắt buộc', color: '#8a8f98', symbol: '□' },
  inaccuracy: { label: 'Thiếu chính xác', color: '#e0a526', symbol: '?!' },
  mistake: { label: 'Sai lầm', color: '#e2732b', symbol: '?' },
  blunder: { label: 'Sai lầm nghiêm trọng', color: '#d23a3a', symbol: '??' },
};

/** Đánh giá theo góc nhìn Trắng. */
export interface Eval {
  cp?: number;
  mate?: number;
}

export interface PositionEval {
  fen: string;
  eval: Eval; // góc nhìn Trắng
  best: string | null; // UCI
  pv: string[]; // UCI
  depth: number;
}

export interface AnalyzedMove {
  ply: number;
  san: string;
  uci: string;
  color: 'w' | 'b';
  fenBefore: string;
  fenAfter: string;
  evalBefore: Eval; // góc nhìn Trắng
  evalAfter: Eval;
  bestUci: string | null;
  bestSan: string | null;
  bestLineSan: string; // biến tốt nhất từ thế trước nước đi
  replyLineSan: string; // biến tốt nhất sau nước đi (đối phương trả lời)
  cpLoss: number;
  winDrop: number; // điểm % xác suất thắng bị mất
  accuracy: number;
  cls: MoveClass;
  explanation: string;
}

export interface GameAnalysis {
  moves: AnalyzedMove[];
  positions: PositionEval[];
  accuracy: { w: number; b: number };
  acpl: { w: number; b: number };
  counts: { w: Record<MoveClass, number>; b: Record<MoveClass, number> };
  depth: number;
}

const MATE_CP = 10000;

/** Quy đổi đánh giá thành centipawn (chiếu hết = ±10000 trừ khoảng cách). */
export function evalToCp(e: Eval): number {
  if (e.mate !== undefined) {
    if (e.mate === 0) return e.cp ?? 0; // thế đã bị chiếu hết: cp mang dấu bên thắng
    return e.mate > 0 ? MATE_CP - e.mate * 10 : -MATE_CP - e.mate * 10;
  }
  return e.cp ?? 0;
}

/** Xác suất thắng (0–100) theo công thức Lichess. */
export function winPercent(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  const acc = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

export function formatEval(e: Eval): string {
  if (e.mate !== undefined) {
    if (e.mate === 0) return '#';
    return e.mate > 0 ? `M${e.mate}` : `-M${Math.abs(e.mate)}`;
  }
  const v = (e.cp ?? 0) / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}`;
}

/** Engine trả về điểm theo bên đang đi → chuyển về góc nhìn Trắng. */
export function lineToWhiteEval(line: EngineLine | undefined, turn: 'w' | 'b'): Eval {
  if (!line) return { cp: 0 };
  const s = turn === 'w' ? 1 : -1;
  if (line.mate !== undefined) return { mate: line.mate * s };
  return { cp: (line.cp ?? 0) * s };
}

function terminalEval(chess: Chess): Eval | null {
  if (chess.isCheckmate()) return { mate: 0, cp: chess.turn() === 'w' ? -MATE_CP : MATE_CP };
  if (chess.isDraw() || chess.isStalemate()) return { cp: 0 };
  return null;
}

export function classify(winDrop: number, isBest: boolean, onlyMove: boolean): MoveClass {
  if (onlyMove) return 'forced';
  if (isBest) return 'best';
  if (winDrop < 2) return 'excellent';
  if (winDrop < 5) return 'good';
  if (winDrop < 10) return 'inaccuracy';
  if (winDrop < 20) return 'mistake';
  return 'blunder';
}

/** Vật chất thay đổi bao nhiêu (theo góc nhìn `color`) sau khi đi hết biến. */
function materialSwing(fen: string, uciLine: string[], color: 'w' | 'b', plies = 6): number {
  const c = new Chess(fen);
  const before = materialBalance(c);
  let n = 0;
  for (const u of uciLine) {
    if (n >= plies) break;
    if (!tryUci(c, u)) break;
    n++;
  }
  // Tránh dừng giữa chuỗi đổi quân: tiếp tục nếu nước cuối là bắt quân
  const after = materialBalance(c);
  const s = color === 'w' ? 1 : -1;
  return (after - before) * s;
}

function firstCaptureInfo(fen: string, uci: string): { piece: string; square: string } | null {
  const c = new Chess(fen);
  const m = tryUci(c, uci);
  if (m && m.captured) return { piece: PIECE_NAMES_VI[m.captured], square: m.to };
  return null;
}

function describeEval(e: Eval, color: 'w' | 'b'): string {
  const cp = evalToCp(e) * (color === 'w' ? 1 : -1);
  if (e.mate !== undefined && e.mate !== 0) {
    const forMe = (e.mate > 0) === (color === 'w');
    return forMe ? `bạn có chiếu hết trong ${Math.abs(e.mate)} nước` : `đối phương có chiếu hết trong ${Math.abs(e.mate)} nước`;
  }
  if (Math.abs(cp) < 40) return 'thế cờ cân bằng';
  const side = cp > 0 ? 'bạn' : 'đối phương';
  const v = Math.abs(cp) / 100;
  if (v < 1.2) return `${side} nhỉnh hơn một chút (${v.toFixed(1)})`;
  if (v < 3) return `${side} có lợi thế rõ (${v.toFixed(1)})`;
  return `${side} có lợi thế quyết định (${v.toFixed(1)})`;
}

function explain(m: Omit<AnalyzedMove, 'explanation'>, posBefore: PositionEval, posAfter: PositionEval): string {
  const color = m.color;
  const parts: string[] = [];
  const opp = color === 'w' ? 'b' : 'w';

  if (m.cls === 'forced') return `Đây là nước hợp lệ duy nhất. Sau nước này: ${describeEval(m.evalAfter, color)}.`;

  if (m.cls === 'best') {
    parts.push(`${m.san} trùng với lựa chọn số một của Stockfish.`);
    const cap = firstCaptureInfo(m.fenBefore, m.uci);
    if (cap) parts.push(`Nước đi bắt ${cap.piece} ở ${cap.square}.`);
    const after = new Chess(m.fenAfter);
    if (after.isCheckmate()) parts.push('Chiếu hết, ván cờ kết thúc!');
    else if (after.isCheck()) parts.push('Nước đi chiếu Vua, buộc đối phương phải phản ứng.');
    parts.push(`Đánh giá: ${describeEval(m.evalAfter, color)}.`);
    return parts.join(' ');
  }

  if (m.cls === 'excellent' || m.cls === 'good') {
    parts.push(`${m.san} là nước ${m.cls === 'excellent' ? 'rất tốt' : 'hợp lý'}, chỉ kém lựa chọn của engine (${m.bestSan}) rất ít (mất ${m.cpLoss} centipawn).`);
    parts.push(`Đánh giá: ${describeEval(m.evalAfter, color)}.`);
    return parts.join(' ');
  }

  // Thiếu chính xác / sai lầm / sai lầm nghiêm trọng: tìm nguyên nhân cụ thể
  const afterMate = posAfter.eval.mate;
  const beforeMate = posBefore.eval.mate;
  const oppMates = afterMate !== undefined && afterMate !== 0 && (afterMate > 0) === (opp === 'w');
  const iHadMate = beforeMate !== undefined && beforeMate !== 0 && (beforeMate > 0) === (color === 'w');

  if (oppMates) {
    parts.push(`${m.san} cho phép đối phương chiếu hết trong ${Math.abs(afterMate!)} nước: ${m.replyLineSan}.`);
  } else if (iHadMate && !(m.evalAfter.mate !== undefined && (m.evalAfter.mate > 0) === (color === 'w'))) {
    parts.push(`Bỏ lỡ chiếu hết! Có biến chiếu hết trong ${Math.abs(beforeMate!)} nước: ${m.bestLineSan}.`);
  } else {
    // Mất vật chất do biến trả lời của đối phương?
    const lossAfter = materialSwing(m.fenAfter, posAfter.pv, color);
    const gainBest = posBefore.best ? materialSwing(m.fenBefore, posBefore.pv, color) : 0;
    const playedGain = materialSwing(m.fenBefore, [m.uci, ...posAfter.pv], color);
    if (lossAfter <= -2 && playedGain < 0) {
      const reply = posAfter.pv[0];
      const cap = reply ? firstCaptureInfo(m.fenAfter, reply) : null;
      parts.push(
        cap
          ? `${m.san} để hở quân: đối phương có thể bắt ${cap.piece} ở ${cap.square}. Biến tiếp theo: ${m.replyLineSan}.`
          : `${m.san} để mất khoảng ${Math.abs(lossAfter)} điểm vật chất sau biến ${m.replyLineSan}.`,
      );
    } else if (gainBest >= 2 && gainBest > playedGain) {
      const cap = posBefore.best ? firstCaptureInfo(m.fenBefore, posBefore.best) : null;
      parts.push(
        cap
          ? `Bỏ lỡ cơ hội bắt ${cap.piece} ở ${cap.square}. Biến tốt nhất: ${m.bestLineSan} (thắng khoảng ${gainBest} điểm vật chất).`
          : `Bỏ lỡ đòn chiến thuật thắng khoảng ${gainBest} điểm vật chất: ${m.bestLineSan}.`,
      );
    } else {
      parts.push(`${m.san} làm thế cờ xấu đi về mặt vị trí (mất ${m.cpLoss} centipawn).`);
      parts.push(`Phương án tốt hơn là ${m.bestSan}: ${m.bestLineSan}.`);
      const after = new Chess(m.fenAfter);
      const reply = posAfter.pv[0];
      if (reply) {
        const r = tryUci(after, reply);
        if (r && (r.san.includes('+') || r.captured)) parts.push(`Sau nước của bạn, đối phương có ${r.san} rất mạnh.`);
      }
    }
  }
  parts.push(`Đánh giá trước: ${formatEval(m.evalBefore)} → sau: ${formatEval(m.evalAfter)} (${describeEval(m.evalAfter, color)}).`);
  return parts.join(' ');
}

export interface AnalyzeProgress {
  done: number;
  total: number;
}

/**
 * Phân tích toàn bộ ván cờ.
 * @param startFen FEN ban đầu
 * @param sanMoves danh sách nước SAN
 */
export async function analyzeGame(
  startFen: string,
  sanMoves: string[],
  depth: number,
  onProgress?: (p: AnalyzeProgress) => void,
  isCancelled?: () => boolean,
): Promise<GameAnalysis | null> {
  const engine = getAnalysisEngine();
  await engine.newGame();
  const chess = new Chess(startFen);
  const fens = [chess.fen()];
  const played: Move[] = [];
  for (const san of sanMoves) {
    const mv = chess.move(san);
    played.push(mv);
    fens.push(chess.fen());
  }

  const positions: PositionEval[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (isCancelled?.()) return null;
    const c = new Chess(fens[i]);
    const term = terminalEval(c);
    if (term) {
      positions.push({ fen: fens[i], eval: term, best: null, pv: [], depth: 0 });
    } else {
      const res = await engine.analyze(fens[i], { depth });
      positions.push({
        fen: fens[i],
        eval: lineToWhiteEval(res.lines[0], c.turn()),
        best: res.bestmove,
        pv: res.lines[0]?.pv ?? (res.bestmove ? [res.bestmove] : []),
        depth: res.depth,
      });
    }
    onProgress?.({ done: i + 1, total: fens.length });
  }

  const moves: AnalyzedMove[] = [];
  const emptyCounts = (): Record<MoveClass, number> => ({ best: 0, excellent: 0, good: 0, forced: 0, inaccuracy: 0, mistake: 0, blunder: 0 });
  const counts = { w: emptyCounts(), b: emptyCounts() };
  const accs = { w: [] as number[], b: [] as number[] };
  const losses = { w: [] as number[], b: [] as number[] };

  played.forEach((mv, idx) => {
    const before = positions[idx];
    const after = positions[idx + 1];
    const color = mv.color;
    const s = color === 'w' ? 1 : -1;
    const cpBefore = evalToCp(before.eval) * s;
    let cpAfter = evalToCp(after.eval) * s;
    const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
    const isBest = before.best === uci;
    if (isBest) cpAfter = Math.max(cpAfter, cpBefore - 0); // nước tốt nhất không bị phạt do dao động độ sâu
    const wpBefore = winPercent(cpBefore);
    const wpAfter = winPercent(cpAfter);
    const winDrop = isBest ? 0 : Math.max(0, wpBefore - wpAfter);
    const cpLoss = isBest ? 0 : Math.max(0, Math.min(1000, Math.min(cpBefore, 1000) - Math.max(cpAfter, -1000)));
    const legalCount = new Chess(before.fen).moves().length;
    const cls = classify(winDrop, isBest, legalCount === 1);
    const accuracy = isBest || legalCount === 1 ? 100 : moveAccuracy(wpBefore, wpAfter);
    const bestSanArr = before.best ? uciLineToSan(before.fen, [before.best]) : [];
    const base = {
      ply: idx + 1,
      san: mv.san,
      uci,
      color,
      fenBefore: before.fen,
      fenAfter: after.fen,
      evalBefore: before.eval,
      evalAfter: after.eval,
      bestUci: before.best,
      bestSan: bestSanArr[0] ?? null,
      bestLineSan: formatLine(before.fen, uciLineToSan(before.fen, before.pv, 8)),
      replyLineSan: formatLine(after.fen, uciLineToSan(after.fen, after.pv, 6)),
      cpLoss: Math.round(cpLoss),
      winDrop: Math.round(winDrop * 10) / 10,
      accuracy: Math.round(accuracy * 10) / 10,
      cls,
    };
    const am: AnalyzedMove = { ...base, explanation: explain(base, before, after) };
    moves.push(am);
    counts[color][cls]++;
    accs[color].push(accuracy);
    losses[color].push(Math.min(cpLoss, 1000));
  });

  const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : 0);
  return {
    moves,
    positions,
    accuracy: { w: avg(accs.w), b: avg(accs.b) },
    acpl: { w: Math.round(avg(losses.w)), b: Math.round(avg(losses.b)) },
    counts,
    depth,
  };
}
