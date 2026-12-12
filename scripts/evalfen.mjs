// Dùng: node scripts/evalfen.mjs "<fen>" [depth] [multipv]
import { createEngine } from './sfnode.mjs';
import { Chess } from 'chess.js';
const [fen, depth = '18', mpv = '3'] = process.argv.slice(2);
const e = createEngine();
const r = await e.analyse(fen, +depth, +mpv);
for (const l of r.lines) {
  const c = new Chess(fen); const san = [];
  for (const u of l.pv.slice(0, 10)) { try { san.push(c.move({ from: u.slice(0,2), to: u.slice(2,4), promotion: u[4] }).san); } catch { break; } }
  console.log(l.mate !== undefined ? `M${l.mate}` : (l.cp/100).toFixed(2), san.join(' '));
}
e.quit();
