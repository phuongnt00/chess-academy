import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Board, { type BoardMove } from '../components/Board';
import MoveList from '../components/MoveList';
import EvalBar from '../components/EvalBar';
import { Modal, PageHeader, Segmented } from '../components/ui';
import { buildPgn, useGame, type GameState } from '../hooks/useGame';
import { AI_LEVELS, type AiLevel } from '../data/aiLevels';
import { getPlayEngine, getAnalysisEngine, type EngineLine } from '../lib/engine';
import { capturedPieces, formatLine, parseUci, START_FEN, uciLineToSan } from '../lib/chessUtils';
import { lineToWhiteEval, type Eval } from '../lib/analysis';
import { useProgress } from '../state/ProgressContext';
import { playSound, soundForSan } from '../lib/sound';
import { detectOpening } from '../data/openings';
import type { GameRecord } from '../state/types';
import { Chess } from 'chess.js';

type Mode = 'ai' | 'local';
interface TimeControl { id: string; label: string; base: number; inc: number }
const TIME_CONTROLS: TimeControl[] = [
  { id: 'none', label: 'Không giới hạn', base: 0, inc: 0 },
  { id: '3+2', label: '3+2', base: 180, inc: 2 },
  { id: '5+0', label: '5+0', base: 300, inc: 0 },
  { id: '10+0', label: '10+0', base: 600, inc: 0 },
  { id: '15+10', label: '15+10', base: 900, inc: 10 },
];

interface Setup {
  mode: Mode;
  level: number;
  color: 'w' | 'b' | 'random';
  moveTime: number;
  tc: string;
  showEval: boolean;
  autoFlip: boolean;
}

interface Saved {
  setup: Setup;
  playerColor: 'w' | 'b';
  game: GameState;
  clocks: { w: number; b: number } | null;
  gameId: string;
  finished: boolean;
}

const SAVE_KEY = 'chess-academy:current-game';
const SETUP_KEY = 'chess-academy:play-setup';

function loadSaved(): Saved | null {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    return s ? (JSON.parse(s) as Saved) : null;
  } catch {
    return null;
  }
}

const defaultSetup: Setup = { mode: 'ai', level: 2, color: 'w', moveTime: AI_LEVELS[1].defaultMoveTime, tc: 'none', showEval: false, autoFlip: false };

function lineScore(l: EngineLine): number {
  if (l.mate !== undefined) return l.mate > 0 ? 100000 - l.mate : -100000 - l.mate;
  return l.cp ?? 0;
}

/** Chọn nước cho AI theo cấp độ (Stockfish + ngẫu nhiên có kiểm soát ở cấp thấp). */
async function chooseAiMove(fen: string, level: AiLevel, moveTime: number): Promise<string | null> {
  const engine = getPlayEngine();
  const res = await engine.analyze(fen, { depth: level.depth, movetime: moveTime, multipv: level.multipv, skill: level.skill });
  if (level.multipv > 1 && res.lines.length > 1 && Math.random() < level.randomness) {
    const best = lineScore(res.lines[0]);
    const pool = res.lines.filter((l) => l.pv[0] && best - lineScore(l) <= level.maxLoss);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)].pv[0];
  }
  return res.bestmove;
}

const fmtClock = (s: number) => {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export default function Play() {
  const saved = useMemo(loadSaved, []);
  const navigate = useNavigate();
  const { data, recordGame } = useProgress();
  const [setup, setSetup] = useState<Setup>(() => {
    try {
      return { ...defaultSetup, ...(JSON.parse(localStorage.getItem(SETUP_KEY) ?? '{}') as Partial<Setup>) };
    } catch {
      return defaultSetup;
    }
  });
  const [active, setActive] = useState<Saved | null>(saved && !saved.finished ? saved : null);
  const game = useGame(active?.game);
  const [orientation, setOrientation] = useState<'white' | 'black'>(active?.playerColor === 'b' ? 'black' : 'white');
  const [thinking, setThinking] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [hint, setHint] = useState<{ uci: string; san: string; line: string } | null>(null);
  const [hintLoading, setHintLoading] = useState(false);
  const [clocks, setClocks] = useState<{ w: number; b: number } | null>(active?.clocks ?? null);
  const [flag, setFlag] = useState<'w' | 'b' | null>(null);
  const [resigned, setResigned] = useState<'w' | 'b' | null>(null);
  const [agreedDraw, setAgreedDraw] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [drawMsg, setDrawMsg] = useState<string | null>(null);
  const [evalNow, setEvalNow] = useState<Eval | null>(null);
  const genRef = useRef(0);
  const recordedRef = useRef<string | null>(null);

  const level = AI_LEVELS.find((l) => l.id === (active?.setup.level ?? setup.level))!;
  const mode = active?.setup.mode ?? setup.mode;
  const playerColor = active?.playerColor ?? 'w';
  const aiColor = playerColor === 'w' ? 'b' : 'w';
  const tc = TIME_CONTROLS.find((t) => t.id === (active?.setup.tc ?? 'none'))!;

  // Kết thúc ván
  const endInfo = useMemo(() => {
    if (resigned) return { result: (resigned === 'w' ? '0-1' : '1-0') as GameRecord['result'], reason: `${resigned === 'w' ? 'Trắng' : 'Đen'} xin thua` };
    if (flag) {
      const other = flag === 'w' ? 'b' : 'w';
      const c = new Chess(game.fen);
      // Hết giờ nhưng đối phương không đủ quân chiếu hết → hòa
      const board = c.board().flat().filter((p) => p && p.color === other && p.type !== 'k');
      const insufficient = board.length === 0 || (board.length === 1 && (board[0]!.type === 'n' || board[0]!.type === 'b'));
      if (insufficient) return { result: '1/2-1/2' as const, reason: 'Hết giờ, đối phương không đủ quân chiếu hết' };
      return { result: (flag === 'w' ? '0-1' : '1-0') as GameRecord['result'], reason: `${flag === 'w' ? 'Trắng' : 'Đen'} hết giờ` };
    }
    if (agreedDraw) return { result: '1/2-1/2' as const, reason: 'Hai bên đồng ý hòa' };
    if (game.end.over) return { result: game.end.result, reason: game.end.reason };
    return null;
  }, [resigned, flag, agreedDraw, game.end, game.fen]);

  const isOver = !!endInfo;

  // Lưu ván đang chơi để tiếp tục sau khi tải lại trang
  useEffect(() => {
    if (!active) return;
    const s: Saved = { ...active, game: game.state, clocks, finished: isOver };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
  }, [active, game.state, clocks, isOver]);

  useEffect(() => {
    try {
      localStorage.setItem(SETUP_KEY, JSON.stringify(setup));
    } catch {
      /* ignore */
    }
  }, [setup]);

  // Ghi nhận ván đã kết thúc (một lần)
  useEffect(() => {
    if (!active || !endInfo || recordedRef.current === active.gameId) return;
    recordedRef.current = active.gameId;
    let outcome: GameRecord['outcome'];
    if (mode === 'ai') {
      outcome = endInfo.result === '1/2-1/2' ? 'draw' : (endInfo.result === '1-0') === (playerColor === 'w') ? 'win' : 'loss';
    }
    const white = mode === 'ai' ? (playerColor === 'w' ? data.displayName : `Stockfish L${level.id}`) : 'Trắng';
    const black = mode === 'ai' ? (playerColor === 'b' ? data.displayName : `Stockfish L${level.id}`) : 'Đen';
    const pgn = buildPgn(game.state.startFen, game.state.moves, {
      Event: 'Chess Academy',
      Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
      White: white,
      Black: black,
      Result: endInfo.result,
      Termination: endInfo.reason,
    });
    recordGame(
      {
        id: active.gameId,
        date: Date.now(),
        mode,
        aiLevel: mode === 'ai' ? level.id : undefined,
        playerColor,
        result: endInfo.result,
        outcome,
        reason: endInfo.reason,
        pgn,
        sans: game.state.moves,
        startFen: game.state.startFen,
        timeControl: tc.id,
      },
      mode === 'ai' ? level.elo : undefined,
    );
    playSound('end', data.settings.sound);
    setResultOpen(true);
    setActive((a) => (a ? { ...a, finished: true } : a));
  }, [endInfo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đồng hồ
  useEffect(() => {
    if (!active || !clocks || isOver || game.state.moves.length === 0) return;
    const turn = game.turn;
    let last = performance.now();
    const t = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setClocks((c) => {
        if (!c) return c;
        const v = c[turn] - dt;
        if (v <= 0) {
          setFlag(turn);
          return { ...c, [turn]: 0 };
        }
        return { ...c, [turn]: v };
      });
    }, 100);
    return () => window.clearInterval(t);
  }, [active, game.turn, isOver, game.state.moves.length, clocks === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const afterMove = useCallback(
    (san: string, mover: 'w' | 'b') => {
      playSound(soundForSan(san), data.settings.sound);
      setHint(null);
      if (clocks && tc.inc) setClocks((c) => (c ? { ...c, [mover]: c[mover] + tc.inc } : c));
    },
    [clocks, tc.inc, data.settings.sound],
  );

  // Lượt AI
  useEffect(() => {
    if (!active || mode !== 'ai' || isOver || game.turn !== aiColor) return;
    const gen = ++genRef.current;
    setThinking(true);
    const fen = game.fen;
    const started = Date.now();
    chooseAiMove(fen, level, active.setup.moveTime)
      .then(async (uci) => {
        const wait = Math.max(0, 350 - (Date.now() - started));
        if (wait) await new Promise((r) => setTimeout(r, wait));
        if (gen !== genRef.current || !uci) return;
        const mv = game.play(parseUci(uci));
        if (mv) afterMove(mv.san, aiColor);
        setEngineError(null);
      })
      .catch((e) => setEngineError(`Không chạy được Stockfish: ${e?.message ?? e}`))
      .finally(() => {
        if (gen === genRef.current) setThinking(false);
      });
  }, [active, game.fen, isOver]); // eslint-disable-line react-hooks/exhaustive-deps

  // Đánh giá trực tiếp (tùy chọn)
  useEffect(() => {
    if (!active?.setup.showEval) return;
    const engine = getAnalysisEngine();
    const fen = game.fen;
    const signal = { cancelled: false };
    engine.interrupt();
    engine.analyze(fen, { depth: 14, signal }).then((r) => {
      if (!signal.cancelled && r.lines[0]) setEvalNow(lineToWhiteEval(r.lines[0], new Chess(fen).turn()));
    });
    return () => {
      signal.cancelled = true;
    };
  }, [game.fen, active?.setup.showEval]);

  const onMove = (m: BoardMove) => {
    if (!active || isOver) return false;
    if (mode === 'ai' && (game.turn !== playerColor || thinking)) return false;
    const mover = game.turn;
    const mv = game.play(m);
    if (!mv) return false;
    afterMove(mv.san, mover);
    if (mode === 'local' && active.setup.autoFlip) setOrientation(mover === 'w' ? 'black' : 'white');
    return true;
  };

  const start = () => {
    const color = setup.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : setup.color;
    const t = TIME_CONTROLS.find((x) => x.id === setup.tc)!;
    const s: Saved = {
      setup: { ...setup },
      playerColor: setup.mode === 'ai' ? color : 'w',
      game: { startFen: START_FEN, moves: [], future: [] },
      clocks: t.base ? { w: t.base, b: t.base } : null,
      gameId: `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      finished: false,
    };
    genRef.current++;
    getPlayEngine().interrupt();
    getPlayEngine().newGame().catch(() => undefined);
    game.load(s.game);
    setClocks(s.clocks);
    setFlag(null);
    setResigned(null);
    setAgreedDraw(false);
    setHint(null);
    setEvalNow(null);
    setResultOpen(false);
    setOrientation(s.playerColor === 'b' ? 'black' : 'white');
    recordedRef.current = null;
    setActive(s);
  };

  const undo = () => {
    genRef.current++;
    getPlayEngine().interrupt();
    setThinking(false);
    setHint(null);
    if (mode === 'ai') {
      // Lùi về lượt của người chơi
      const n = game.turn === playerColor ? 2 : 1;
      game.undo(Math.min(n, game.state.moves.length));
    } else game.undo(1);
  };

  const redo = () => {
    genRef.current++;
    getPlayEngine().interrupt();
    setThinking(false);
    if (mode === 'ai') game.redo(Math.min(2, game.state.future.length));
    else game.redo(1);
  };

  const askHint = async () => {
    if (isOver) return;
    setHintLoading(true);
    try {
      const fen = game.fen;
      const r = await getAnalysisEngine().analyze(fen, { depth: 15 });
      if (r.bestmove && fen === game.fen) {
        const sans = uciLineToSan(fen, r.lines[0]?.pv ?? [r.bestmove], 6);
        setHint({ uci: r.bestmove, san: sans[0], line: formatLine(fen, sans) });
      }
    } catch (e) {
      setEngineError(String(e));
    } finally {
      setHintLoading(false);
    }
  };

  const offerDraw = async () => {
    if (mode !== 'ai') {
      setAgreedDraw(true);
      return;
    }
    if (game.state.moves.length < 30) {
      setDrawMsg('Stockfish từ chối: ván cờ còn quá sớm (cần ít nhất 15 nước).');
      return;
    }
    const r = await getAnalysisEngine().analyze(game.fen, { depth: 14 });
    const ev = lineToWhiteEval(r.lines[0], game.turn);
    const cpForAi = (ev.mate !== undefined ? (ev.mate > 0 ? 1000 : -1000) : ev.cp ?? 0) * (aiColor === 'w' ? 1 : -1);
    if (cpForAi <= 40) {
      setDrawMsg(`Stockfish chấp nhận hòa (đánh giá ${(cpForAi / 100).toFixed(2)} theo góc nhìn AI).`);
      setAgreedDraw(true);
    } else setDrawMsg(`Stockfish từ chối: AI đang có lợi (+${(cpForAi / 100).toFixed(2)}).`);
  };

  const captured = capturedPieces(game.history);
  const opening = detectOpening(game.state.moves);
  const glyph: Record<string, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' };

  const topColor = orientation === 'white' ? 'b' : 'w';
  const bottomColor = orientation === 'white' ? 'w' : 'b';
  const nameOf = (c: 'w' | 'b') => (mode === 'ai' ? (c === playerColor ? data.displayName : `Stockfish · ${level.name}`) : c === 'w' ? 'Trắng' : 'Đen');

  const PlayerBar = ({ c }: { c: 'w' | 'b' }) => (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-2 min-w-0">
        <div className={`w-7 h-7 rounded-md flex items-center justify-center text-lg ${c === 'w' ? 'bg-white border border-[#ddd]' : 'bg-[#2b2b2b] text-white'}`}>{mode === 'ai' && c === aiColor ? '♚' : '♔'}</div>
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">
            {nameOf(c)} {mode === 'ai' && c === aiColor && thinking && <span className="text-xs text-wood-600 animate-pulse">đang nghĩ…</span>}
          </div>
          <div className="text-xs text-[#6b7a72] h-4">{captured[c === 'w' ? 'b' : 'w'].map((p, i) => <span key={i}>{glyph[p]}</span>)}</div>
        </div>
      </div>
      {clocks && (
        <div className={`font-mono text-lg font-bold px-3 py-1 rounded-lg ${game.turn === c && !isOver ? 'bg-forest-700 text-white' : 'bg-[#efe9dd] text-[#1c2b23]'} ${clocks[c] < 20 ? 'text-red-600' : ''}`}>
          {fmtClock(clocks[c])}
        </div>
      )}
    </div>
  );

  if (!active) {
    return (
      <div>
        <PageHeader title="Chơi cờ" subtitle="Đấu với Stockfish ở 6 cấp độ hoặc chơi hai người trên cùng thiết bị." />
        <SetupPanel setup={setup} setSetup={setSetup} onStart={start} lastGame={saved} onResume={saved && !saved.finished ? () => setActive(saved) : undefined} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={mode === 'ai' ? `Đấu với Stockfish – Level ${level.id}: ${level.name}` : 'Hai người chơi'}
        subtitle={opening ? `${opening.opening.eco} · ${opening.opening.name}` : mode === 'ai' ? `Bạn cầm quân ${playerColor === 'w' ? 'Trắng' : 'Đen'} · Elo AI ước lượng ${level.elo}` : undefined}
        right={
          <button className="btn-ghost btn-sm" onClick={() => { genRef.current++; getPlayEngine().interrupt(); setActive(null); }}>
            ⚙ Ván mới / cài đặt
          </button>
        }
      />
      {engineError && <div className="mb-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm p-3">{engineError}</div>}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="max-w-[640px] w-full mx-auto">
          <PlayerBar c={topColor} />
          <div className="flex gap-2">
            {active.setup.showEval && <EvalBar evaluation={evalNow} orientation={orientation} />}
            <div className="flex-1">
              <Board
                id="play"
                fen={game.fen}
                orientation={orientation}
                movable={isOver ? 'none' : mode === 'ai' ? playerColor : 'both'}
                onMove={onMove}
                lastMove={game.lastMove}
                arrows={hint ? [[hint.uci.slice(0, 2), hint.uci.slice(2, 4), 'rgba(168,116,58,0.9)']] : undefined}
              />
            </div>
          </div>
          <PlayerBar c={bottomColor} />
        </div>

        <div className="space-y-4">
          <div className="card p-4">
            <div className="grid grid-cols-4 gap-2">
              <button className="btn-ghost btn-sm" onClick={undo} disabled={!game.state.moves.length || isOver} title="Đi lại">↶ Undo</button>
              <button className="btn-ghost btn-sm" onClick={redo} disabled={!game.state.future.length || isOver} title="Đi tới">↷ Redo</button>
              <button className="btn-ghost btn-sm" onClick={start} title="Chơi lại từ đầu">⟲ Restart</button>
              <button className="btn-ghost btn-sm" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))} title="Lật bàn cờ">⇅ Lật</button>
              <button className="btn-wood btn-sm col-span-2" onClick={askHint} disabled={isOver || hintLoading || (mode === 'ai' && game.turn !== playerColor)}>
                💡 {hintLoading ? 'Đang tính…' : 'Gợi ý'}
              </button>
              <button className="btn-ghost btn-sm" onClick={offerDraw} disabled={isOver || !game.state.moves.length}>½ Hòa</button>
              <button className="btn-ghost btn-sm text-red-700" onClick={() => setResigned(mode === 'ai' ? playerColor : game.turn)} disabled={isOver || !game.state.moves.length}>⚑ Thua</button>
            </div>
            {hint && (
              <div className="mt-3 rounded-xl bg-wood-50 border border-wood-200 p-3 text-sm">
                <b>Stockfish gợi ý: {hint.san}</b>
                <div className="text-xs text-[#6b5a45] mt-1">Biến tiếp theo: {hint.line}</div>
              </div>
            )}
            {drawMsg && <div className="mt-3 text-xs text-[#5f6f66]">{drawMsg}</div>}
            {isOver && (
              <div className="mt-3 rounded-xl bg-forest-50 p-3 text-sm">
                <b>{endInfo!.result}</b> – {endInfo!.reason}
                <div className="flex gap-2 mt-2">
                  <button className="btn-primary btn-sm" onClick={() => navigate(`/analysis?game=${active.gameId}`)}>🔍 Phân tích ván</button>
                  <button className="btn-ghost btn-sm" onClick={start}>Ván mới</button>
                </div>
              </div>
            )}
          </div>
          <div className="card p-3">
            <div className="flex items-center justify-between px-1 pb-2">
              <span className="label">Biên bản (SAN)</span>
              <button
                className="text-xs text-forest-700 hover:underline"
                onClick={() => navigator.clipboard?.writeText(buildPgn(game.state.startFen, game.state.moves, { Event: 'Chess Academy' }))}
              >
                Sao chép PGN
              </button>
            </div>
            <MoveList sans={game.state.moves} current={game.state.moves.length} />
          </div>
          <div className="card p-3 text-xs text-[#5f6f66] font-mono break-all">
            <span className="label block mb-1 font-sans">FEN</span>
            {game.fen}
          </div>
        </div>
      </div>

      <Modal open={resultOpen && !!endInfo} onClose={() => setResultOpen(false)} title="Kết thúc ván cờ">
        {endInfo && (
          <div className="text-center space-y-3">
            <div className="text-5xl">{endInfo.result === '1/2-1/2' ? '🤝' : mode === 'ai' && (endInfo.result === '1-0') === (playerColor === 'w') ? '🏆' : mode === 'ai' ? '♟' : '🏁'}</div>
            <div className="text-2xl font-bold text-forest-900">{endInfo.result}</div>
            <div className="text-sm text-[#5f6f66]">{endInfo.reason}</div>
            {mode === 'ai' && <div className="text-sm">Elo đấu cờ hiện tại: <b>{data.playRating}</b></div>}
            <div className="flex gap-2 justify-center pt-2">
              <button className="btn-primary" onClick={() => navigate(`/analysis?game=${active.gameId}`)}>🔍 Phân tích bằng Stockfish</button>
              <button className="btn-ghost" onClick={start}>Ván mới</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function SetupPanel({ setup, setSetup, onStart, onResume, lastGame }: { setup: Setup; setSetup: (s: Setup) => void; onStart: () => void; onResume?: () => void; lastGame: Saved | null }) {
  const upd = (p: Partial<Setup>) => setSetup({ ...setup, ...p });
  return (
    <div className="grid lg:grid-cols-[1fr_360px] gap-5 items-start">
      <div className="card p-5 space-y-5">
        <div>
          <div className="label mb-2">Chế độ</div>
          <Segmented value={setup.mode} onChange={(v) => upd({ mode: v })} options={[{ value: 'ai', label: '🤖 Player vs AI' }, { value: 'local', label: '👥 White vs Black' }]} />
        </div>
        {setup.mode === 'ai' && (
          <>
            <div>
              <div className="label mb-2">Cấp độ AI</div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">
                {AI_LEVELS.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => upd({ level: l.id, moveTime: l.defaultMoveTime })}
                    className={`text-left rounded-xl border p-3 transition ${setup.level === l.id ? 'border-forest-600 bg-forest-50 ring-2 ring-forest-100' : 'border-[#e6dfd2] hover:border-forest-300'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">Level {l.id} · {l.name}</span>
                      <span className="chip bg-wood-100 text-wood-700">~{l.elo}</span>
                    </div>
                    <div className="text-xs text-[#6b7a72] mt-1">{l.description}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="label mb-2">Màu quân của bạn</div>
              <Segmented value={setup.color} onChange={(v) => upd({ color: v })} options={[{ value: 'w', label: '♔ Trắng' }, { value: 'b', label: '♚ Đen' }, { value: 'random', label: '🎲 Ngẫu nhiên' }]} />
            </div>
            <div>
              <div className="label mb-2">Thời gian suy nghĩ của AI: {(setup.moveTime / 1000).toFixed(1)} giây/nước</div>
              <input type="range" min={100} max={5000} step={100} value={setup.moveTime} onChange={(e) => upd({ moveTime: Number(e.target.value) })} className="w-full accent-forest-700" />
              <p className="text-xs text-[#8a978f] mt-1">Thời gian dài hơn giúp AI tính sâu hơn (trong giới hạn độ sâu của cấp độ).</p>
            </div>
          </>
        )}
        <div>
          <div className="label mb-2">Thời gian ván đấu</div>
          <Segmented value={setup.tc} onChange={(v) => upd({ tc: v })} options={TIME_CONTROLS.map((t) => ({ value: t.id, label: t.label }))} />
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-forest-700" checked={setup.showEval} onChange={(e) => upd({ showEval: e.target.checked })} /> Hiện thanh đánh giá</label>
          {setup.mode === 'local' && <label className="flex items-center gap-2"><input type="checkbox" className="accent-forest-700" checked={setup.autoFlip} onChange={(e) => upd({ autoFlip: e.target.checked })} /> Tự lật bàn sau mỗi nước</label>}
        </div>
        <div className="flex gap-2">
          <button className="btn-primary px-6 py-3 text-base" onClick={onStart}>▶ Bắt đầu ván mới</button>
          {onResume && <button className="btn-ghost px-6 py-3" onClick={onResume}>Tiếp tục ván đang dở ({lastGame?.game.moves.length ?? 0} nước)</button>}
        </div>
      </div>
      <div className="card p-5 text-sm text-[#4c5c53] space-y-2">
        <div className="font-serif text-lg font-bold text-forest-900">Luật được kiểm tra đầy đủ</div>
        <p>Mọi nước đi được kiểm tra bằng chess.js: nhập thành, bắt tốt qua đường, phong cấp (chọn quân), chiếu, chiếu hết, hết nước, lặp lại 3 lần, luật 50 nước và không đủ quân.</p>
        <p>Đối thủ AI là Stockfish 18 chạy ngay trong trình duyệt (WebAssembly) – không cần máy chủ.</p>
        <p>Undo/Redo, gợi ý nước đi, xin hòa và phân tích sau ván đều dùng engine thật.</p>
      </div>
    </div>
  );
}
