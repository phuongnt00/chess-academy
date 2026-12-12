// Stockfish trong Node để kiểm định nội dung (dùng cho scripts/, không dùng trong app).
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
export function createEngine() {
  // Dự án dùng "type": "module", nên chép engine sang thư mục CommonJS riêng để Node chạy được.
  const dir = path.join(here, '.engine');
  if (!fs.existsSync(path.join(dir, 'stockfish-18-lite-single.js'))) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"commonjs"}');
    for (const f of ['stockfish-18-lite-single.js', 'stockfish-18-lite-single.wasm'])
      fs.copyFileSync(path.join(here, '../public/stockfish', f), path.join(dir, f));
  }
  const p = spawn(process.execPath, [path.join(dir, 'stockfish-18-lite-single.js')]);
  let buf = '';
  const waiters = [];
  p.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      for (const w of [...waiters]) w(line);
    }
  });
  const send = (c) => p.stdin.write(c + '\n');
  const wait = (pred, onLine) => new Promise((res) => {
    const f = (l) => { onLine?.(l); if (pred(l)) { waiters.splice(waiters.indexOf(f), 1); res(l); } };
    waiters.push(f);
  });
  let chain = Promise.resolve();
  const ready = (async () => { await new Promise(r => setTimeout(r, 300)); const w = wait(l => l === 'uciok'); send('uci'); await w; const r = wait(l => l === 'readyok'); send('isready'); await r; })();
  async function analyse(fen, depth = 18, multipv = 1, maxMs = 6000) {
    await ready;
    const job = chain.then(async () => {
      send(`setoption name MultiPV value ${multipv}`);
      const r = wait(l => l === 'readyok'); send('isready'); await r;
      const lines = {};
      const done = wait(l => l.startsWith('bestmove'), (l) => {
        if (l.startsWith('info') && l.includes(' pv ')) {
          const t = l.split(' ');
          const o = { pv: [] };
          for (let k = 0; k < t.length; k++) {
            if (t[k] === 'multipv') o.multipv = +t[++k];
            else if (t[k] === 'depth') o.depth = +t[++k];
            else if (t[k] === 'score') { const kind = t[++k]; const v = +t[++k]; if (kind === 'cp') o.cp = v; else o.mate = v; }
            else if (t[k] === 'pv') { o.pv = t.slice(k + 1); break; }
          }
          lines[o.multipv || 1] = o;
        }
      });
      send(`position fen ${fen}`); send(`go depth ${depth} movetime ${maxMs}`);
      const bm = await done;
      return { best: bm.split(' ')[1], lines: Object.values(lines).sort((a, b) => a.multipv - b.multipv) };
    });
    chain = job.catch(() => {});
    return job;
  }
  return { analyse, quit: () => p.kill() };
}
