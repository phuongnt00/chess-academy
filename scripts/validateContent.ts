/**
 * Kiểm định toàn bộ nội dung bài học, puzzle và khai cuộc:
 *  - FEN hợp lệ, mọi nước đi hợp lệ theo chess.js
 *  - Bài tập có lời giải tồn tại (chiếu hết, bắt hết quân, nhập thành…)
 *  - Stockfish xác nhận nước được chấp nhận không kém nước tốt nhất quá nhiều
 *  - Puzzle: lời giải trùng/ngang nước tốt nhất của Stockfish
 * Chạy: npm run validate:content   (thêm --no-engine để bỏ qua Stockfish)
 */
import { Chess, type Move } from 'chess.js';
import { ALL_CHAPTERS } from '../src/data/lessons';
import type { Goal, TaskStep } from '../src/data/lessons/types';
import { PUZZLES } from '../src/data/puzzles';
import { OPENINGS } from '../src/data/openings';
// @ts-expect-error – module JS
import { createEngine } from './sfnode.mjs';

const useEngine = !process.argv.includes('--no-engine');
const engine = useEngine ? createEngine() : null;
let errors = 0;
let warnings = 0;
const err = (where: string, msg: string) => { errors++; console.log(`✗ ${where}: ${msg}`); };
const warn = (where: string, msg: string) => { warnings++; console.log(`! ${where}: ${msg}`); };

const norm = (s: string) => s.replace(/[+#!?]/g, '');

function load(fen: string, where: string, allowInvalid = false): Chess | null {
  try {
    const c = new Chess(fen);
    // Thế cờ bất hợp lệ: bên KHÔNG đến lượt đang bị chiếu
    const flipped = new Chess(withTurn(fen, c.turn() === 'w' ? 'b' : 'w'));
    if (flipped.inCheck()) err(where, `bên không đến lượt đang bị chiếu (thế cờ bất hợp lệ): ${fen}`);
    return c;
  } catch (e) {
    if (!allowInvalid) err(where, `FEN không hợp lệ: ${fen} (${(e as Error).message})`);
    return null;
  }
}

function withTurn(fen: string, t: 'w' | 'b') {
  const p = fen.split(' ');
  p[1] = t;
  p[3] = '-';
  return p.join(' ');
}

function legalMoves(c: Chess, free: boolean): Move[] {
  const ms = c.moves({ verbose: true });
  return free ? ms.filter((m) => m.captured !== 'k') : ms;
}

function playSan(c: Chess, san: string): Move | null {
  try {
    return c.move(san);
  } catch {
    // so khớp bỏ ký hiệu +/#
    const m = c.moves({ verbose: true }).find((x) => norm(x.san) === norm(san));
    if (m) return c.move(m.san);
    return null;
  }
}

function enemyCount(c: Chess, color: 'w' | 'b'): number {
  let n = 0;
  for (const r of c.board()) for (const s of r) if (s && s.color !== color && s.type !== 'k') n++;
  return n;
}

function bfsCaptureAll(fen: string, maxMoves: number): boolean {
  const start = new Chess(fen);
  const me = start.turn();
  let frontier = [fen];
  for (let d = 0; d < maxMoves; d++) {
    const next: string[] = [];
    for (const f of frontier) {
      const c = new Chess(f);
      for (const m of legalMoves(c, true)) {
        const c2 = new Chess(f);
        c2.move(m.san);
        if (enemyCount(c2, me) === 0) return true;
        if (m.captured) next.push(withTurn(c2.fen(), me));
      }
    }
    frontier = next;
  }
  return false;
}

async function evalAfterMove(fen: string, san: string, depth: number): Promise<number | null> {
  if (!engine) return null;
  const c = new Chess(fen);
  const m = playSan(c, san);
  if (!m) return null;
  if (c.isCheckmate()) return 100000;
  if (c.isDraw() || c.isStalemate()) return 0;
  const r = await engine.analyse(c.fen(), depth, 1);
  const l = r.lines[0];
  if (!l) throw new Error(`Stockfish không trả về biến nào cho FEN ${c.fen()} (bestmove ${r.best})`);
  const v = l.mate !== undefined ? (l.mate > 0 ? 100000 - l.mate * 100 : -100000 - l.mate * 100) : l.cp;
  return -v;
}

async function bestEval(fen: string, depth: number) {
  const r = await engine!.analyse(fen, depth, 1);
  const l = r.lines[0];
  if (!l) throw new Error(`Stockfish không trả về biến nào cho FEN ${fen} (bestmove ${r.best})`);
  const v = l.mate !== undefined ? (l.mate > 0 ? 100000 - l.mate * 100 : -100000 - l.mate * 100) : l.cp;
  const c = new Chess(fen);
  const mv = c.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] });
  return { v: v as number, san: mv.san };
}

async function checkTask(t: TaskStep, where: string) {
  const c = load(t.fen, where);
  if (!c) return;
  const goal: Goal = t.goal;
  const free = !!t.free;
  const moves = legalMoves(c, free);
  if (!moves.length) return err(where, 'không có nước đi hợp lệ');
  switch (goal.kind) {
    case 'moves': {
      for (const a of goal.accept) {
        const c2 = new Chess(t.fen);
        if (!playSan(c2, a)) err(where, `nước chấp nhận không hợp lệ: ${a}`);
      }
      for (const w of Object.keys(goal.wrong ?? {})) {
        const c2 = new Chess(t.fen);
        if (!playSan(c2, w)) warn(where, `nước "sai" không hợp lệ (vô dụng): ${w}`);
        if (goal.accept.map(norm).includes(norm(w))) err(where, `nước ${w} vừa đúng vừa sai`);
      }
      if (engine && !free) {
        const best = await bestEval(t.fen, 16);
        for (const a of goal.accept) {
          const v = await evalAfterMove(t.fen, a, 14);
          if (v === null) continue;
          const loss = best.v - v;
          if (loss > 120) warn(where, `${a} kém nước tốt nhất (${best.san}) ${loss}cp`);
        }
        if (!goal.accept.map(norm).includes(norm(best.san))) {
          const accVals = await Promise.all(goal.accept.map((a) => evalAfterMove(t.fen, a, 14)));
          const top = Math.max(...accVals.map((x) => x ?? -1e9));
          if (best.v - top > 80) warn(where, `Stockfish thích ${best.san} hơn các nước chấp nhận (${best.v} vs ${top})`);
        }
      }
      break;
    }
    case 'line': {
      for (const line of goal.lines) {
        const c2 = new Chess(t.fen);
        for (let i = 0; i < line.length; i++) {
          const before = c2.fen();
          const m = playSan(c2, line[i]);
          if (!m) { err(where, `biến không hợp lệ tại ${line[i]} (${line.join(' ')})`); break; }
          if (engine && i % 2 === 0 && !c2.isCheckmate()) {
            const best = await bestEval(before, 16);
            const v = await evalAfterMove(before, line[i], 14);
            if (v !== null && best.v - v > 120) warn(where, `nước ${line[i]} kém ${best.san} (${best.v} vs ${v})`);
          }
        }
      }
      break;
    }
    case 'mate': {
      const mates = moves.filter((m) => { const c2 = new Chess(t.fen); c2.move(m.san); return c2.isCheckmate(); });
      if (!mates.length) err(where, 'không có nước chiếu hết');
      else console.log(`  · ${where}: chiếu hết = ${mates.map((m) => m.san).join(', ')}`);
      break;
    }
    case 'capture-all':
      if (!free) warn(where, 'capture-all nên dùng free');
      if (!bfsCaptureAll(t.fen, goal.maxMoves ?? 8)) err(where, `không thể bắt hết trong ${goal.maxMoves} nước`);
      break;
    case 'castle': {
      const ok = moves.some((m) => (goal.side ? m.flags.includes(goal.side) : m.flags.includes('k') || m.flags.includes('q')));
      if (!ok) err(where, 'không có nước nhập thành hợp lệ');
      break;
    }
    case 'promote':
      if (!moves.some((m) => m.promotion && (!goal.piece || m.promotion === goal.piece))) err(where, 'không có nước phong cấp');
      if (engine && goal.piece) {
        const best = await bestEval(t.fen, 18);
        if (!best.san.includes('=' + goal.piece.toUpperCase())) warn(where, `Stockfish chọn ${best.san}`);
      }
      break;
    case 'en-passant':
      if (!moves.some((m) => m.flags.includes('e'))) err(where, 'không có nước bắt qua đường');
      break;
    case 'reach':
      break;
    case 'engine':
      if (engine) {
        const best = await bestEval(t.fen, 16);
        console.log(`  · ${where}: engine best = ${best.san} (${best.v})`);
      }
      break;
  }
}

async function main() {
  const ids = new Set<string>();
  for (const ch of ALL_CHAPTERS) {
    for (const lesson of ch.lessons) {
      if (ids.has(lesson.id)) err(lesson.id, 'trùng id');
      ids.add(lesson.id);
      for (let i = 0; i < lesson.steps.length; i++) {
        const s = lesson.steps[i];
        const where = `${lesson.id}#${i + 1}(${s.type})`;
        if (s.type === 'info') {
          if (s.fen && s.fen.split(' ')[0] !== '8/8/8/8/8/8/8/8') load(s.fen, where);
          if (s.showMovesFrom && s.fen) {
            const c = load(s.fen, where);
            if (c && !c.moves({ square: s.showMovesFrom as never }).length) err(where, `không có nước từ ${s.showMovesFrom}`);
          }
        } else if (s.type === 'quiz') {
          if (s.answer < 0 || s.answer >= s.options.length) err(where, 'đáp án ngoài phạm vi');
          if (s.fen && s.fen.split(' ')[0] !== '8/8/8/8/8/8/8/8') load(s.fen, where);
        } else if (s.type === 'demo') {
          const c = load(s.fen, where);
          if (!c) continue;
          let fen = s.fen;
          for (const mv of s.moves) {
            const c2 = new Chess(fen);
            const m = playSan(c2, mv);
            if (!m || m.captured === 'k') { err(where, `nước demo không hợp lệ: ${mv}`); break; }
            fen = s.free ? withTurn(c2.fen(), m.color) : c2.fen();
          }
          if (s.captions && s.captions.length !== s.moves.length) warn(where, 'số chú thích khác số nước');
        } else {
          await checkTask(s, where);
        }
      }
    }
  }

  // Puzzle
  const pids = new Set<string>();
  for (const p of PUZZLES) {
    const where = `puzzle ${p.id}`;
    if (pids.has(p.id)) err(where, 'trùng id');
    pids.add(p.id);
    const c = load(p.fen, where);
    if (!c) continue;
    for (let i = 0; i < p.moves.length; i++) {
      const u = p.moves[i];
      const before = c.fen();
      let m: Move | null = null;
      try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { m = null; }
      if (!m) { err(where, `nước ${u} không hợp lệ`); break; }
      if (engine && i % 2 === 0) {
        const r = await engine.analyse(before, 18, 2);
        const l1 = r.lines[0];
        const isMateTheme = p.themes.some((t) => t.startsWith('mateIn'));
        if (c.isCheckmate()) continue;
        if (r.best !== u) {
          // chấp nhận nếu cũng chiếu hết cùng độ dài
          const v = await evalAfterMove(before, m.san, 16);
          const bv = l1.mate !== undefined ? 100000 - l1.mate * 100 : l1.cp;
          if (v === null || bv - v > 60) warn(where, `nước ${i + 1} (${m.san}) khác Stockfish (${r.best}, ${l1.mate !== undefined ? 'M' + l1.mate : l1.cp})`);
        }
        if (isMateTheme && i === 0) {
          const n = Number(p.themes.find((t) => t.startsWith('mateIn'))!.slice(6));
          if (l1.mate !== n) err(where, `Stockfish thấy mate ${l1.mate ?? '–'} thay vì ${n}`);
        }
      }
    }
    if (p.themes.some((t) => t.startsWith('mateIn')) && !c.isCheckmate()) err(where, 'lời giải mate không kết thúc bằng chiếu hết');
    if (p.moves.length % 2 === 0) err(where, 'lời giải phải kết thúc bằng nước của người giải');
  }

  // Khai cuộc
  for (const o of OPENINGS) {
    const c = new Chess();
    for (const mv of o.moves) {
      if (!playSan(c, mv.san)) { err(`opening ${o.id}`, `nước ${mv.san} không hợp lệ`); break; }
    }
  }

  console.log(`\nKết quả: ${errors} lỗi, ${warnings} cảnh báo. Đã kiểm tra ${ids.size} bài học, ${PUZZLES.length} puzzle, ${OPENINGS.length} khai cuộc.`);
  engine?.quit();
  process.exit(errors ? 1 : 0);
}

main();
