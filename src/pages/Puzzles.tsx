import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import Board, { type BoardMove } from '../components/Board';
import { PageHeader, Segmented } from '../components/ui';
import { dailyPuzzle, nextPuzzleFor, PUZZLE_CATEGORIES, PUZZLES, THEME_META, type Puzzle } from '../data/puzzles';
import { useProgress } from '../state/ProgressContext';
import { useStudyTimer } from '../hooks/useStudyTimer';
import { formatLine, moveToUci, parseUci, uciLineToSan } from '../lib/chessUtils';
import { getAnalysisEngine } from '../lib/engine';
import { evalToCp, lineToWhiteEval } from '../lib/analysis';
import { playSound, soundForSan } from '../lib/sound';
import { todayKey } from '../lib/rating';

type Tab = 'daily' | 'train' | 'browse';

export default function Puzzles() {
  useStudyTimer(true);
  const { data } = useProgress();
  const [tab, setTab] = useState<Tab>('daily');
  const [category, setCategory] = useState('all');
  const solvedSet = useMemo(() => new Set(data.puzzleAttempts.filter((a) => a.solved).map((a) => a.id)), [data.puzzleAttempts]);
  const daily = useMemo(() => dailyPuzzle(), []);
  const [current, setCurrent] = useState<Puzzle | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (tab === 'daily') setCurrent(daily);
    if (tab === 'train') setCurrent(nextPuzzleFor(data.puzzleRating, solvedSet, category));
    if (tab === 'browse') setCurrent(null);
  }, [tab, category]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => {
    setCurrent(nextPuzzleFor(data.puzzleRating, solvedSet, category, current?.id));
    setNonce((n) => n + 1);
  };

  return (
    <div>
      <PageHeader
        title="Puzzle Training"
        subtitle="Mọi lời giải đều được Stockfish kiểm chứng. Nếu bạn tìm ra một nước khác cũng thắng, engine sẽ chấm và chấp nhận."
        right={
          <div className="card px-4 py-2 text-center">
            <div className="label">Rating puzzle</div>
            <div className="text-2xl font-bold text-forest-800">{data.puzzleRating}</div>
          </div>
        }
      />
      <div className="flex flex-wrap gap-3 mb-5 items-center">
        <Segmented value={tab} onChange={setTab} options={[{ value: 'daily', label: '📅 Daily Puzzle' }, { value: 'train', label: '🎯 Luyện theo Elo' }, { value: 'browse', label: '📚 Danh sách' }]} />
        {tab !== 'daily' && <Segmented value={category} onChange={(v) => { setCategory(v); setNonce((n) => n + 1); }} options={PUZZLE_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} />}
      </div>

      {tab === 'browse' && !current && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {PUZZLES.filter(PUZZLE_CATEGORIES.find((c) => c.id === category)!.filter)
            .sort((a, b) => a.rating - b.rating)
            .map((p) => (
              <button key={p.id} onClick={() => setCurrent(p)} className="card p-4 text-left hover:shadow-lg transition">
                <div className="flex justify-between items-center">
                  <span className="chip bg-wood-100 text-wood-700">{p.rating}</span>
                  {solvedSet.has(p.id) && <span className="chip bg-forest-100 text-forest-700">✓ Đã giải</span>}
                </div>
                <div className="font-semibold text-forest-900 mt-2">{p.title}</div>
                <div className="text-xs text-[#6b7a72] mt-1">{p.themes.map((t) => THEME_META[t]?.name ?? t).join(' · ')}</div>
              </button>
            ))}
        </div>
      )}

      {current && (
        <>
          {tab === 'browse' && (
            <button className="btn-ghost btn-sm mb-3" onClick={() => setCurrent(null)}>← Danh sách</button>
          )}
          {tab === 'daily' && data.dailySolved[todayKey()] && (
            <div className="mb-3 rounded-xl bg-forest-50 border border-forest-100 p-3 text-sm text-forest-900">✓ Bạn đã giải Daily Puzzle hôm nay. Quay lại vào ngày mai để nhận bài mới!</div>
          )}
          <PuzzleSolver key={`${current.id}-${nonce}`} puzzle={current} daily={tab === 'daily'} onNext={tab === 'daily' ? () => { setTab('train'); } : next} nextLabel={tab === 'daily' ? 'Luyện thêm puzzle →' : 'Puzzle tiếp theo →'} />
        </>
      )}
      {tab === 'train' && !current && <div className="card p-6 text-center">Không có puzzle trong nhóm này.</div>}
    </div>
  );
}

type Status = 'playing' | 'checking' | 'solved' | 'failed';

export function PuzzleSolver({ puzzle, daily, onNext, nextLabel }: { puzzle: Puzzle; daily: boolean; onNext: () => void; nextLabel: string }) {
  const { data, recordPuzzle } = useProgress();
  const playerColor = new Chess(puzzle.fen).turn();
  const [fen, setFen] = useState(puzzle.fen);
  const [ply, setPly] = useState(0); // số nước đã đi trong lời giải
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [status, setStatus] = useState<Status>('playing');
  const [msg, setMsg] = useState<string>('');
  const [engineMode, setEngineMode] = useState(false);
  const [failedOnce, setFailedOnce] = useState(false);
  const [rated, setRated] = useState<{ before: number; after: number } | null>(null);
  const [hint, setHint] = useState(false);
  const [playerMovesDone, setPlayerMovesDone] = useState(0);
  const totalPlayerMoves = Math.ceil(puzzle.moves.length / 2);
  const solutionSan = useMemo(() => formatLine(puzzle.fen, uciLineToSan(puzzle.fen, puzzle.moves)), [puzzle]);
  const isMate = puzzle.themes.some((t) => t.startsWith('mateIn'));

  const rate = (solved: boolean) => {
    if (rated) return;
    setRated(recordPuzzle({ id: puzzle.id, rating: puzzle.rating, themes: puzzle.themes, solved, daily }));
  };

  const finishSolved = () => {
    setStatus('solved');
    playSound('success', data.settings.sound);
    if (!failedOnce) rate(!hint);
  };

  const opponentReply = (afterFen: string, uci: string | null, nextPly: number) => {
    window.setTimeout(async () => {
      let reply = uci;
      if (!reply) {
        const r = await getAnalysisEngine().analyze(afterFen, { depth: 14 });
        reply = r.bestmove;
      }
      if (!reply) return;
      const c = new Chess(afterFen);
      const m = c.move(parseUci(reply));
      playSound(soundForSan(m.san), data.settings.sound);
      setFen(c.fen());
      setLastMove([m.from, m.to]);
      setPly(nextPly + 1);
      setStatus('playing');
      setMsg(`Đối phương đi ${m.san}. Tiếp tục!`);
    }, 550);
  };

  const onMove = (bm: BoardMove) => {
    if (status !== 'playing') return false;
    const before = fen;
    const c = new Chess(fen);
    let m;
    try {
      m = c.move(bm);
    } catch {
      return false;
    }
    const uci = moveToUci(m);
    playSound(soundForSan(m.san), data.settings.sound);
    setFen(c.fen());
    setLastMove([m.from, m.to]);
    const done = playerMovesDone + 1;
    const expected = puzzle.moves[ply];

    const accept = (alt: boolean) => {
      setPlayerMovesDone(done);
      if (c.isCheckmate() || done >= totalPlayerMoves) {
        setMsg(alt ? `${m.san} – một lời giải khác cũng đúng (Stockfish xác nhận)!` : `${m.san} – chính xác!`);
        finishSolved();
        return;
      }
      setStatus('checking');
      setMsg(alt ? `${m.san} cũng thắng (Stockfish xác nhận). Tiếp tục theo engine…` : `${m.san} – đúng!`);
      if (alt || engineMode) {
        setEngineMode(true);
        opponentReply(c.fen(), null, ply + 1);
      } else opponentReply(c.fen(), puzzle.moves[ply + 1], ply + 1);
    };

    const reject = (text: string) => {
      setStatus('failed');
      setMsg(text);
      playSound('error', data.settings.sound);
      if (!failedOnce) {
        setFailedOnce(true);
        rate(false);
      }
    };

    if (!engineMode && uci === expected) {
      accept(false);
      return true;
    }
    if (c.isCheckmate()) {
      accept(true);
      return true;
    }
    // Kiểm tra bằng Stockfish: nước khác có tốt ngang lời giải không?
    setStatus('checking');
    setMsg('Stockfish đang kiểm tra nước đi…');
    (async () => {
      try {
        const engine = getAnalysisEngine();
        const bestRes = await engine.analyze(before, { depth: 16 });
        const bestCp = evalToCp(lineToWhiteEval(bestRes.lines[0], 'w'));
        const after = await engine.analyze(c.fen(), { depth: 15 });
        const afterCp = c.isDraw() ? 0 : -evalToCp(lineToWhiteEval(after.lines[0], 'w'));
        const loss = bestCp - afterCp;
        const mateKept = bestRes.lines[0]?.mate !== undefined && bestRes.lines[0].mate! > 0 && after.lines[0]?.mate !== undefined && after.lines[0].mate! < 0 && -after.lines[0].mate! < bestRes.lines[0].mate!;
        const ok = isMate ? mateKept : loss <= 60 && afterCp >= 150;
        if (ok) accept(true);
        else {
          const reply = after.lines[0]?.pv ? formatLine(c.fen(), uciLineToSan(c.fen(), after.lines[0].pv, 4)) : '';
          reject(`${m.san} chưa đúng.${reply ? ` Đối phương có thể đáp: ${reply}.` : ''} (Stockfish: mất ${Math.min(9999, Math.max(0, Math.round(loss)))} centipawn so với nước tốt nhất)`);
        }
      } catch (e) {
        reject(`${m.san} không khớp lời giải (không chạy được Stockfish để kiểm tra: ${String(e)}).`);
      }
    })();
    return true;
  };

  const retry = () => {
    setFen(puzzle.fen);
    setPly(0);
    setPlayerMovesDone(0);
    setLastMove(null);
    setStatus('playing');
    setEngineMode(false);
    setMsg('Thử lại! (Kết quả rating đã được ghi nhận ở lần đầu.)');
  };

  const showSolution = () => {
    if (!failedOnce && !rated) {
      setFailedOnce(true);
      rate(false);
    }
    setStatus('failed');
    setMsg(`Lời giải: ${solutionSan}`);
    // Trình diễn lời giải trên bàn
    const c = new Chess(puzzle.fen);
    let i = 0;
    setFen(puzzle.fen);
    const t = window.setInterval(() => {
      if (i >= puzzle.moves.length) return window.clearInterval(t);
      const m = c.move(parseUci(puzzle.moves[i++]));
      setFen(c.fen());
      setLastMove([m.from, m.to]);
    }, 900);
  };

  const hintSquare = hint && status === 'playing' && !engineMode ? puzzle.moves[ply]?.slice(0, 2) : null;

  return (
    <div className="grid lg:grid-cols-[minmax(0,600px)_1fr] gap-6 items-start">
      <div className="w-full max-w-[600px] mx-auto">
        <Board id="puzzle" fen={fen} orientation={playerColor === 'w' ? 'white' : 'black'} movable={status === 'playing' ? playerColor : 'none'} onMove={onMove} lastMove={lastMove} hintSquare={hintSquare} />
      </div>
      <div className="card p-5 space-y-4 lg:sticky lg:top-6">
        <div>
          <div className="flex flex-wrap gap-2 mb-2">
            {daily && <span className="chip bg-forest-700 text-white">Daily · {new Date().toLocaleDateString('vi-VN')}</span>}
            <span className="chip bg-wood-100 text-wood-700">Rating {puzzle.rating}</span>
            {puzzle.themes.map((t) => <span key={t} className="chip bg-forest-50 text-forest-700">{THEME_META[t]?.name ?? t}</span>)}
          </div>
          <h2 className="font-serif text-xl font-bold text-forest-900">{puzzle.title}</h2>
          <p className="text-sm text-[#5f6f66] mt-1">
            <b>{playerColor === 'w' ? 'Trắng' : 'Đen'}</b> đi. {isMate ? `Tìm chiếu hết trong ${puzzle.themes.find((t) => t.startsWith('mateIn'))!.slice(6)} nước.` : `Tìm nước tốt nhất (${totalPlayerMoves} nước của bạn).`}
          </p>
        </div>

        {msg && (
          <div className={`rounded-xl p-3 text-sm ${status === 'solved' ? 'bg-forest-50 border border-forest-200 text-forest-900' : status === 'failed' ? 'bg-red-50 border border-red-200 text-red-800' : 'bg-wood-50 border border-wood-200 text-[#5a4630]'}`}>
            {status === 'checking' && <span className="inline-block animate-spin mr-1">⟳</span>}
            {msg}
          </div>
        )}

        {rated && (
          <div className="text-sm">
            Rating: {rated.before} → <b className={rated.after >= rated.before ? 'text-forest-700' : 'text-red-700'}>{rated.after} ({rated.after >= rated.before ? '+' : ''}{rated.after - rated.before})</b>
          </div>
        )}

        {(status === 'solved' || status === 'failed') && (
          <div className="rounded-xl bg-[#f7f4ec] p-4 text-sm leading-relaxed">
            <div className="label mb-1">Giải thích chi tiết</div>
            <p className="text-[#2c3a33]">{puzzle.explanation}</p>
            <div className="mt-2 font-mono text-forest-800">{solutionSan}</div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {status === 'playing' && (
            <>
              <button className="btn-ghost btn-sm" onClick={() => setHint(true)} disabled={hint || engineMode}>💡 Gợi ý (không tính điểm)</button>
              <button className="btn-ghost btn-sm" onClick={showSolution}>👁 Xem lời giải</button>
            </>
          )}
          {status === 'failed' && <button className="btn-ghost btn-sm" onClick={retry}>⟲ Thử lại</button>}
          {(status === 'solved' || status === 'failed') && <button className="btn-primary btn-sm" onClick={onNext}>{nextLabel}</button>}
        </div>
      </div>
    </div>
  );
}
