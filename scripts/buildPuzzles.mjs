// Dựng src/data/puzzles.data.json từ scripts/puzzleSeeds.mjs bằng Stockfish.
// Chạy: node scripts/buildPuzzles.mjs
import fs from 'fs';
import { Chess } from 'chess.js';
import { createEngine } from './sfnode.mjs';
import { SEEDS } from './puzzleSeeds.mjs';

const e = createEngine();
const DEPTH = 20;
const score = (l) => (l.mate !== undefined ? (l.mate > 0 ? 100000 - l.mate * 100 : -100000 - l.mate * 100) : l.cp);
const out = [];
let problems = 0;

for (const s of SEEDS) {
  const c = new Chess(s.fen);
  const moves = [];
  const sans = [];
  const notes = [];
  let mateN = null;
  let playerPlies = 0;
  for (let ply = 0; ply < 20; ply++) {
    if (c.isGameOver()) break;
    const isPlayer = ply % 2 === 0;
    const r = await e.analyse(c.fen(), DEPTH, isPlayer ? 2 : 1);
    const [l1, l2] = r.lines;
    if (ply === 0 && l1.mate !== undefined && l1.mate > 0) mateN = l1.mate;
    let uci = r.best;
    if (ply === 0 && s.first) {
      const m = new Chess(c.fen()).move(s.first);
      const want = m.from + m.to + (m.promotion ?? '');
      if (want !== uci) {
        // chấp nhận nếu ngang điểm
        const alt = r.lines.find((l) => l.pv[0] === want);
        if (!alt || score(l1) - score(alt) > 30) { notes.push(`engine thích ${r.best} hơn ${s.first} (${l1.mate !== undefined ? 'M' + l1.mate : l1.cp})`); }
        uci = want;
      }
    }
    if (isPlayer && l2 && !(mateN && ply === (mateN - 1) * 2)) {
      const gap = score(l1) - score(l2);
      const bothMateSame = l1.mate !== undefined && l2.mate === l1.mate;
      if (bothMateSame || gap < 150) notes.push(`nước ${ply / 2 + 1}: lời giải không duy nhất (${l2.pv[0]} chênh ${gap})`);
    }
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    moves.push(uci);
    sans.push(m.san);
    if (isPlayer) playerPlies++;
    if (c.isCheckmate()) break;
    if (!mateN && isPlayer && playerPlies >= (s.plies ?? 1)) break;
  }
  const themes = s.themes ? [...s.themes] : [];
  if (mateN) themes.unshift(`mateIn${mateN}`);
  if (!c.isCheckmate() && mateN) notes.push('không kết thúc bằng chiếu hết');
  if (notes.length) { problems++; console.log(`! ${s.id}: ${notes.join('; ')}`); }
  console.log(`${s.id} [${themes.join(',')}] ${sans.join(' ')}`);
  out.push({ id: s.id, fen: s.fen, moves, rating: s.rating, themes, title: s.title, explanation: s.explain, notes });
}
fs.writeFileSync(new URL('../src/data/puzzles.data.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(`\n${out.length} puzzle, ${problems} cần xem lại.`);
e.quit();
