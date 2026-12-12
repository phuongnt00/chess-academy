import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import Board, { type BoardMove } from '../components/Board';
import EvalBar from '../components/EvalBar';
import EvalGraph from '../components/EvalGraph';
import MoveList from '../components/MoveList';
import { PageHeader, ProgressBar, Segmented } from '../components/ui';
import { analyzeGame, CLASS_META, formatEval, lineToWhiteEval, type Eval, type GameAnalysis, type MoveClass } from '../lib/analysis';
import { getAnalysisEngine, type EngineLine } from '../lib/engine';
import { formatLine, START_FEN, uciLineToSan } from '../lib/chessUtils';
import { useProgress } from '../state/ProgressContext';
import { useStudyTimer } from '../hooks/useStudyTimer';
import type { GameRecord } from '../state/types';

interface Source {
  startFen: string;
  sans: string[];
  title: string;
  gameId?: string;
  playerColor?: 'w' | 'b';
}

const CLASS_ORDER: MoveClass[] = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];

function parsePgn(text: string): Source | string {
  const c = new Chess();
  try {
    c.loadPgn(text.trim());
  } catch (e) {
    return `PGN không hợp lệ: ${(e as Error).message}`;
  }
  const h = c.getHeaders();
  const sans = c.history();
  if (!sans.length) return 'PGN không có nước đi nào.';
  const v = (x?: string) => (x && x !== '?' ? x : undefined);
  return { startFen: h.FEN ?? START_FEN, sans, title: `${v(h.White) ?? 'Trắng'} – ${v(h.Black) ?? 'Đen'}${v(h.Result) && h.Result !== '*' ? ' · ' + h.Result : ''}` };
}

export default function Analysis() {
  useStudyTimer(true);
  const [params, setParams] = useSearchParams();
  const { data, updateGame, recordAnalysis } = useProgress();
  const [tab, setTab] = useState<'game' | 'free'>(params.get('game') ? 'game' : 'game');
  const [source, setSource] = useState<Source | null>(null);
  const [pgnText, setPgnText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = params.get('game');
    if (!id) return;
    const g = data.games.find((x) => x.id === id);
    if (g) setSource(fromRecord(g));
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const fromRecord = (g: GameRecord): Source => ({
    startFen: g.startFen,
    sans: g.sans,
    title: `${g.mode === 'ai' ? `Bạn (${g.playerColor === 'w' ? 'Trắng' : 'Đen'}) vs Stockfish L${g.aiLevel}` : 'Ván hai người'} · ${g.result} · ${new Date(g.date).toLocaleDateString('vi-VN')}`,
    gameId: g.id,
    playerColor: g.mode === 'ai' ? g.playerColor : undefined,
  });

  return (
    <div>
      <PageHeader
        title="Phân tích"
        subtitle="Stockfish 18 đánh giá từng nước: Best / Excellent / Good / Inaccuracy / Mistake / Blunder, centipawn loss, độ chính xác và biến tốt nhất."
        right={<Segmented value={tab} onChange={setTab} options={[{ value: 'game', label: '📊 Báo cáo ván đấu' }, { value: 'free', label: '🧪 Bàn phân tích' }]} />}
      />
      {tab === 'free' ? (
        <FreeAnalysis initialFen={START_FEN} />
      ) : source ? (
        <GameReport
          key={source.gameId ?? source.sans.join(' ')}
          source={source}
          onBack={() => { setSource(null); setParams({}); }}
          onDone={(a) => {
            recordAnalysis();
            if (source.gameId) updateGame(source.gameId, { accuracy: a.accuracy });
          }}
        />
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="card p-5">
            <div className="label mb-3">Ván đấu gần đây</div>
            {data.games.length === 0 && <p className="text-sm text-[#6b7a72]">Chưa có ván nào. Hãy chơi một ván ở mục Play, hoặc dán PGN bên cạnh.</p>}
            <div className="space-y-2 max-h-[420px] overflow-auto scroll-thin">
              {data.games.slice(0, 40).map((g) => (
                <button key={g.id} onClick={() => setSource(fromRecord(g))} className="w-full text-left rounded-xl border border-[#ece6da] p-3 hover:bg-forest-50 transition">
                  <div className="flex justify-between text-sm font-semibold">
                    <span>{g.mode === 'ai' ? `vs Stockfish L${g.aiLevel}` : 'Hai người'} · {g.playerColor === 'w' ? '♔' : '♚'}</span>
                    <span className={g.outcome === 'win' ? 'text-forest-700' : g.outcome === 'loss' ? 'text-red-700' : ''}>{g.result}</span>
                  </div>
                  <div className="text-xs text-[#6b7a72]">
                    {new Date(g.date).toLocaleString('vi-VN')} · {Math.ceil(g.sans.length / 2)} nước · {g.reason}
                    {g.accuracy && ` · Độ chính xác ${g.accuracy[g.playerColor]}%`}
                  </div>
                </button>
              ))}
            </div>
          </div>
          <div className="card p-5">
            <div className="label mb-3">Nhập PGN</div>
            <textarea className="input h-48 font-mono text-xs" placeholder={'[Event "..."]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ...'} value={pgnText} onChange={(e) => setPgnText(e.target.value)} />
            {error && <p className="text-sm text-red-700 mt-2">{error}</p>}
            <button
              className="btn-primary mt-3"
              onClick={() => {
                const r = parsePgn(pgnText);
                if (typeof r === 'string') setError(r);
                else {
                  setError(null);
                  setSource(r);
                }
              }}
            >
              Phân tích PGN
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GameReport({ source, onBack, onDone }: { source: Source; onBack: () => void; onDone: (a: GameAnalysis) => void }) {
  const [depth, setDepth] = useState(12);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ply, setPly] = useState(0);
  const [orientation, setOrientation] = useState<'white' | 'black'>(source.playerColor === 'b' ? 'black' : 'white');
  const cancelRef = useRef(false);

  const fens = useMemo(() => {
    const c = new Chess(source.startFen);
    const out = [c.fen()];
    const last: ([string, string] | null)[] = [null];
    for (const s of source.sans) {
      const m = c.move(s);
      out.push(c.fen());
      last.push([m.from, m.to]);
    }
    return { out, last };
  }, [source]);

  const run = async () => {
    cancelRef.current = false;
    setError(null);
    setAnalysis(null);
    setProgress({ done: 0, total: source.sans.length + 1 });
    try {
      const a = await analyzeGame(source.startFen, source.sans, depth, setProgress, () => cancelRef.current);
      if (a) {
        setAnalysis(a);
        onDone(a);
      }
    } catch (e) {
      setError(`Không chạy được Stockfish: ${String(e)}`);
    } finally {
      setProgress(null);
    }
  };

  useEffect(() => {
    run();
    return () => {
      cancelRef.current = true;
      getAnalysisEngine().interrupt();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') setPly((p) => Math.min(source.sans.length, p + 1));
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [source.sans.length]);

  const move = analysis && ply > 0 ? analysis.moves[ply - 1] : null;
  const posEval: Eval | null = analysis ? analysis.positions[ply].eval : null;
  const bestArrow = analysis && analysis.positions[ply]?.best ? analysis.positions[ply].best! : null;
  const marks = move ? [{ square: move.uci.slice(2, 4), color: CLASS_META[move.cls].color, symbol: CLASS_META[move.cls].symbol }] : [];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button className="btn-ghost btn-sm" onClick={onBack}>← Chọn ván khác</button>
        <div className="font-semibold text-forest-900">{source.title}</div>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <span className="text-[#6b7a72]">Độ sâu</span>
          <Segmented value={depth} onChange={setDepth} options={[10, 12, 14, 16].map((d) => ({ value: d, label: String(d) }))} />
          <button className="btn-primary btn-sm" onClick={run} disabled={!!progress}>Phân tích lại</button>
        </div>
      </div>
      {error && <div className="mb-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{error}</div>}
      {progress && (
        <div className="card p-4 mb-4">
          <div className="flex justify-between text-sm mb-2">
            <span>Stockfish đang phân tích thế cờ {progress.done}/{progress.total} (độ sâu {depth})…</span>
            <button className="text-xs text-red-700" onClick={() => { cancelRef.current = true; getAnalysisEngine().interrupt(); }}>Hủy</button>
          </div>
          <ProgressBar value={(progress.done / progress.total) * 100} />
        </div>
      )}

      <div className="grid xl:grid-cols-[minmax(0,600px)_1fr] gap-5 items-start">
        <div className="w-full max-w-[600px] mx-auto">
          <div className="flex gap-2">
            <EvalBar evaluation={posEval} orientation={orientation} loading={!!progress} />
            <div className="flex-1">
              <Board id="analysis" fen={fens.out[ply]} orientation={orientation} lastMove={fens.last[ply]} marks={marks} arrows={bestArrow ? [[bestArrow.slice(0, 2), bestArrow.slice(2, 4), 'rgba(31,138,76,0.8)']] : undefined} />
            </div>
          </div>
          <div className="flex justify-center gap-2 mt-3">
            <button className="btn-ghost btn-sm" onClick={() => setPly(0)}>⏮</button>
            <button className="btn-ghost btn-sm" onClick={() => setPly(Math.max(0, ply - 1))}>◀</button>
            <button className="btn-ghost btn-sm" onClick={() => setPly(Math.min(source.sans.length, ply + 1))}>▶</button>
            <button className="btn-ghost btn-sm" onClick={() => setPly(source.sans.length)}>⏭</button>
            <button className="btn-ghost btn-sm" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>⇅</button>
          </div>
          {analysis && <div className="mt-3"><EvalGraph evals={analysis.positions.map((p) => p.eval)} current={ply} onSelect={setPly} /></div>}
        </div>

        <div className="space-y-4">
          {analysis && (
            <div className="card p-4">
              <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-1 text-sm items-center">
                <span />
                <span className="font-semibold text-center">♔ Trắng</span>
                <span className="font-semibold text-center">♚ Đen</span>
                <span className="text-[#6b7a72]">Độ chính xác</span>
                <span className="text-center text-xl font-bold text-forest-800">{analysis.accuracy.w}%</span>
                <span className="text-center text-xl font-bold text-forest-800">{analysis.accuracy.b}%</span>
                <span className="text-[#6b7a72]">Centipawn loss TB</span>
                <span className="text-center">{analysis.acpl.w}</span>
                <span className="text-center">{analysis.acpl.b}</span>
                {CLASS_ORDER.map((c) => (
                  <Row key={c} cls={c} w={analysis.counts.w[c]} b={analysis.counts.b[c]} />
                ))}
              </div>
            </div>
          )}

          {move && (
            <div className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="chip text-white" style={{ backgroundColor: CLASS_META[move.cls].color }}>{CLASS_META[move.cls].symbol} {CLASS_META[move.cls].label}</span>
                <span className="font-mono font-semibold">{Math.ceil(move.ply / 2)}{move.color === 'w' ? '.' : '…'} {move.san}</span>
                <span className="ml-auto text-xs text-[#6b7a72]">{formatEval(move.evalBefore)} → {formatEval(move.evalAfter)}</span>
              </div>
              <p className="text-sm text-[#2c3a33] leading-relaxed">{move.explanation}</p>
              <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                <div className="rounded-lg bg-[#f7f4ec] p-2"><div className="text-[#6b7a72]">Nước tốt nhất</div><b>{move.bestSan ?? '—'}</b></div>
                <div className="rounded-lg bg-[#f7f4ec] p-2"><div className="text-[#6b7a72]">Centipawn loss</div><b>{move.cpLoss}</b></div>
                <div className="rounded-lg bg-[#f7f4ec] p-2"><div className="text-[#6b7a72]">Độ chính xác</div><b>{move.accuracy}%</b></div>
              </div>
              <div className="mt-3 text-xs"><span className="text-[#6b7a72]">Biến tốt nhất: </span><span className="font-mono">{move.bestLineSan || '—'}</span></div>
            </div>
          )}
          {analysis && ply === 0 && (
            <div className="card p-4 text-sm text-[#5f6f66]">Chọn một nước trong biên bản hoặc bấm vào biểu đồ để xem giải thích. Mũi tên xanh là nước tốt nhất của Stockfish tại thế cờ đang xem.</div>
          )}

          <div className="card p-3">
            <MoveList sans={source.sans} current={ply} onSelect={setPly} classes={analysis?.moves.map((m) => m.cls)} startsWithBlack={source.startFen.split(' ')[1] === 'b'} startMoveNumber={Number(source.startFen.split(' ')[5] ?? 1)} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ cls, w, b }: { cls: MoveClass; w: number; b: number }) {
  const m = CLASS_META[cls];
  return (
    <>
      <span className="flex items-center gap-2">
        <span className="w-5 h-5 rounded-full text-[10px] text-white font-bold flex items-center justify-center" style={{ backgroundColor: m.color }}>{m.symbol}</span>
        {m.label}
      </span>
      <span className="text-center font-semibold">{w}</span>
      <span className="text-center font-semibold">{b}</span>
    </>
  );
}

function FreeAnalysis({ initialFen }: { initialFen: string }) {
  const [startFen, setStartFen] = useState(initialFen);
  const [sans, setSans] = useState<string[]>([]);
  const [ply, setPly] = useState(0);
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [depth, setDepth] = useState(0);
  const [fenInput, setFenInput] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');

  const { fen, last } = useMemo(() => {
    const c = new Chess(startFen);
    let lm: [string, string] | null = null;
    for (const s of sans.slice(0, ply)) {
      const m = c.move(s);
      lm = [m.from, m.to];
    }
    return { fen: c.fen(), last: lm };
  }, [startFen, sans, ply]);

  useEffect(() => {
    const engine = getAnalysisEngine();
    let active = true;
    const signal = { cancelled: false };
    setLines([]);
    setDepth(0);
    engine.interrupt();
    const c = new Chess(fen);
    if (c.isGameOver()) return;
    const t = setTimeout(() => {
      engine.analyze(fen, { depth: 20, movetime: 8000, multipv: 3, signal }, (ls, d) => {
        if (active) {
          setLines(ls);
          setDepth(d);
        }
      });
    }, 120);
    return () => {
      active = false;
      signal.cancelled = true;
      clearTimeout(t);
      engine.interrupt();
    };
  }, [fen]);

  const turn = new Chess(fen).turn();
  const top = lines[0] ? lineToWhiteEval(lines[0], turn) : null;

  const onMove = (m: BoardMove) => {
    const c = new Chess(fen);
    try {
      const mv = c.move(m);
      setSans([...sans.slice(0, ply), mv.san]);
      setPly(ply + 1);
      return true;
    } catch {
      return false;
    }
  };

  const playLine = (l: EngineLine) => {
    const add = uciLineToSan(fen, l.pv.slice(0, 1));
    if (add.length) {
      setSans([...sans.slice(0, ply), ...add]);
      setPly(ply + 1);
    }
  };

  return (
    <div className="grid xl:grid-cols-[minmax(0,600px)_1fr] gap-5 items-start">
      <div className="w-full max-w-[600px] mx-auto">
        <div className="flex gap-2">
          <EvalBar evaluation={top} orientation={orientation} loading />
          <div className="flex-1">
            <Board id="free" fen={fen} orientation={orientation} movable="both" onMove={onMove} lastMove={last} arrows={lines.slice(0, 3).filter((l) => l.pv[0]).map((l, i) => [l.pv[0].slice(0, 2), l.pv[0].slice(2, 4), i === 0 ? 'rgba(31,138,76,0.85)' : 'rgba(31,138,76,0.35)'])} />
          </div>
        </div>
        <div className="flex justify-center gap-2 mt-3">
          <button className="btn-ghost btn-sm" onClick={() => setPly(0)}>⏮</button>
          <button className="btn-ghost btn-sm" onClick={() => setPly(Math.max(0, ply - 1))}>◀ Undo</button>
          <button className="btn-ghost btn-sm" onClick={() => setPly(Math.min(sans.length, ply + 1))}>Redo ▶</button>
          <button className="btn-ghost btn-sm" onClick={() => { setSans([]); setPly(0); setStartFen(START_FEN); }}>⟲ Restart</button>
          <button className="btn-ghost btn-sm" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>⇅</button>
        </div>
      </div>
      <div className="space-y-4">
        <div className="card p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="label">Stockfish 18 · MultiPV 3</span>
            <span className="text-xs text-[#6b7a72]">độ sâu {depth}</span>
          </div>
          {lines.length === 0 && <p className="text-sm text-[#6b7a72]">{new Chess(fen).isGameOver() ? 'Ván cờ đã kết thúc ở thế này.' : 'Đang tính…'}</p>}
          <div className="space-y-2">
            {lines.map((l) => {
              const e = lineToWhiteEval(l, turn);
              const sansL = uciLineToSan(fen, l.pv, 10);
              return (
                <button key={l.multipv} onClick={() => playLine(l)} className="w-full text-left rounded-lg bg-[#f7f4ec] hover:bg-forest-50 p-2 text-sm flex gap-3">
                  <b className="w-14 shrink-0 font-mono">{formatEval(e)}</b>
                  <span className="font-mono text-xs leading-5 text-[#2c3a33]">{formatLine(fen, sansL)}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="card p-3">
          <MoveList sans={sans} current={ply} onSelect={setPly} startsWithBlack={startFen.split(' ')[1] === 'b'} />
        </div>
        <div className="card p-4">
          <div className="label mb-2">Tải thế cờ từ FEN</div>
          <div className="flex gap-2">
            <input className="input font-mono text-xs" value={fenInput} onChange={(e) => setFenInput(e.target.value)} placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" />
            <button
              className="btn-primary btn-sm"
              onClick={() => {
                try {
                  new Chess(fenInput.trim());
                  setStartFen(fenInput.trim());
                  setSans([]);
                  setPly(0);
                  setErr(null);
                } catch (e) {
                  setErr((e as Error).message);
                }
              }}
            >
              Tải
            </button>
          </div>
          {err && <p className="text-xs text-red-700 mt-1">FEN không hợp lệ: {err}</p>}
          <div className="text-[11px] font-mono text-[#6b7a72] mt-2 break-all">{fen}</div>
        </div>
      </div>
    </div>
  );
}
