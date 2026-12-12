/**
 * Stockfish 18 (WASM, lite, single-thread) chạy trong Web Worker.
 * Giao tiếp bằng giao thức UCI. Mọi lệnh tìm kiếm được xếp hàng tuần tự
 * nên nhiều thành phần có thể gọi cùng lúc mà không lẫn kết quả.
 */

export interface EngineLine {
  multipv: number;
  depth: number;
  /** Điểm theo góc nhìn bên đang đi (centipawn). */
  cp?: number;
  /** Chiếu hết sau N nước (dương = bên đang đi thắng). */
  mate?: number;
  /** Biến chính dạng UCI, ví dụ ["e2e4","e7e5"]. */
  pv: string[];
}

export interface SearchResult {
  bestmove: string | null;
  lines: EngineLine[];
  depth: number;
}

export interface SearchOptions {
  depth?: number;
  movetime?: number;
  multipv?: number;
  /** 0–20; bỏ trống = toàn lực. */
  skill?: number;
  /** Nếu cancelled = true trước khi lệnh được chạy, lệnh bị bỏ qua (tránh dồn hàng đợi). */
  signal?: { cancelled: boolean };
}

type InfoCallback = (lines: EngineLine[], depth: number) => void;

const ENGINE_FILE = 'stockfish/stockfish-18-lite-single.js';

export function engineUrl(): string {
  return new URL(ENGINE_FILE, document.baseURI).href;
}

export class StockfishEngine {
  private worker: Worker | null = null;
  private listeners = new Set<(line: string) => void>();
  private chain: Promise<unknown> = Promise.resolve();
  private readyPromise: Promise<void> | null = null;
  private searching = false;
  private currentSkill = -1;
  private currentMultiPv = -1;
  public loadError: string | null = null;

  init(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    this.readyPromise = new Promise<void>((resolve, reject) => {
      try {
        const url = engineUrl();
        const wasm = url.replace(/\.js$/, '.wasm');
        this.worker = new Worker(`${url}#${encodeURIComponent(wasm)}`);
      } catch (e) {
        this.loadError = String(e);
        reject(e);
        return;
      }
      this.worker.onmessage = (ev: MessageEvent) => {
        const text = typeof ev.data === 'string' ? ev.data : '';
        if (!text) return;
        for (const line of text.split('\n')) {
          if (line) this.listeners.forEach((l) => l(line));
        }
      };
      this.worker.onerror = (ev) => {
        this.loadError = ev.message || 'Không tải được Stockfish';
        reject(new Error(this.loadError));
      };
      const timer = setTimeout(() => {
        this.loadError = 'Stockfish khởi động quá lâu';
        reject(new Error(this.loadError));
      }, 45000);
      this.waitFor('uciok')
        .then(() => {
          this.send('setoption name Hash value 32');
          return this.isReady();
        })
        .then(() => {
          clearTimeout(timer);
          resolve();
        });
      this.send('uci');
    });
    return this.readyPromise;
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd);
  }

  private waitFor(token: string): Promise<string> {
    return new Promise((resolve) => {
      const fn = (line: string) => {
        if (line.startsWith(token)) {
          this.listeners.delete(fn);
          resolve(line);
        }
      };
      this.listeners.add(fn);
    });
  }

  private isReady(): Promise<void> {
    const p = this.waitFor('readyok').then(() => undefined);
    this.send('isready');
    return p;
  }

  /** Báo engine rằng đây là ván mới (xóa bảng băm). */
  newGame(): Promise<void> {
    return this.enqueue(async () => {
      await this.init();
      this.send('ucinewgame');
      await this.isReady();
    });
  }

  /** Dừng lệnh tìm kiếm đang chạy (kết quả vẫn được trả về với độ sâu hiện có). */
  interrupt() {
    if (this.searching) this.send('stop');
  }

  analyze(fen: string, opts: SearchOptions = {}, onInfo?: InfoCallback): Promise<SearchResult> {
    return this.enqueue(() => this.search(fen, opts, onInfo));
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const p = this.chain.then(job, job);
    this.chain = p.catch(() => undefined);
    return p;
  }

  private async search(fen: string, opts: SearchOptions, onInfo?: InfoCallback): Promise<SearchResult> {
    if (opts.signal?.cancelled) return { bestmove: null, lines: [], depth: 0 };
    await this.init();
    const skill = opts.skill ?? 20;
    const multipv = Math.max(1, opts.multipv ?? 1);
    if (skill !== this.currentSkill) {
      this.send(`setoption name Skill Level value ${skill}`);
      this.currentSkill = skill;
    }
    if (multipv !== this.currentMultiPv) {
      this.send(`setoption name MultiPV value ${multipv}`);
      this.currentMultiPv = multipv;
    }
    await this.isReady();

    const lines = new Map<number, EngineLine>();
    let maxDepth = 0;
    return new Promise<SearchResult>((resolve) => {
      const onLine = (line: string) => {
        if (line.startsWith('info') && line.includes(' pv ')) {
          const parsed = parseInfo(line);
          if (!parsed) return;
          lines.set(parsed.multipv, parsed);
          if (parsed.multipv === 1) maxDepth = parsed.depth;
          if (onInfo) onInfo(sortedLines(lines), maxDepth);
        } else if (line.startsWith('bestmove')) {
          this.listeners.delete(onLine);
          this.searching = false;
          const mv = line.split(' ')[1];
          resolve({
            bestmove: mv && mv !== '(none)' ? mv : null,
            lines: sortedLines(lines),
            depth: maxDepth,
          });
        }
      };
      this.listeners.add(onLine);
      this.searching = true;
      this.send(`position fen ${fen}`);
      const parts = ['go'];
      if (opts.depth) parts.push(`depth ${opts.depth}`);
      if (opts.movetime) parts.push(`movetime ${opts.movetime}`);
      if (!opts.depth && !opts.movetime) parts.push('depth 14');
      this.send(parts.join(' '));
    });
  }

  terminate() {
    this.worker?.terminate();
    this.worker = null;
    this.readyPromise = null;
  }
}

function sortedLines(map: Map<number, EngineLine>): EngineLine[] {
  return [...map.values()].sort((a, b) => a.multipv - b.multipv);
}

export function parseInfo(line: string): EngineLine | null {
  const tokens = line.split(' ');
  const out: EngineLine = { multipv: 1, depth: 0, pv: [] };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'depth') out.depth = Number(tokens[++i]);
    else if (t === 'multipv') out.multipv = Number(tokens[++i]);
    else if (t === 'score') {
      const kind = tokens[++i];
      const val = Number(tokens[++i]);
      if (kind === 'cp') out.cp = val;
      else if (kind === 'mate') out.mate = val;
      // bỏ qua lowerbound/upperbound
    } else if (t === 'pv') {
      out.pv = tokens.slice(i + 1);
      break;
    }
  }
  if (out.cp === undefined && out.mate === undefined) return null;
  return out;
}

// Hai engine độc lập: một cho đối thủ AI/gợi ý, một cho phân tích.
let playEngine: StockfishEngine | null = null;
let analysisEngine: StockfishEngine | null = null;

export function getPlayEngine(): StockfishEngine {
  if (!playEngine) playEngine = new StockfishEngine();
  return playEngine;
}

export function getAnalysisEngine(): StockfishEngine {
  if (!analysisEngine) analysisEngine = new StockfishEngine();
  return analysisEngine;
}
