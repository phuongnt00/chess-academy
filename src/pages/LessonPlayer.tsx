import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chess, type Move } from 'chess.js';
import Board, { type BoardMove } from '../components/Board';
import { ProgressBar } from '../components/ui';
import { findLesson, nextLesson, LEVEL_META, type DemoStep, type QuizStep, type Step, type TaskStep } from '../data/lessons';
import { useProgress } from '../state/ProgressContext';
import { useStudyTimer } from '../hooks/useStudyTimer';
import { getAnalysisEngine } from '../lib/engine';
import { evalToCp, lineToWhiteEval } from '../lib/analysis';
import { formatLine, uciLineToSan, withTurn } from '../lib/chessUtils';
import { playSound, soundForSan } from '../lib/sound';

const norm = (s: string) => s.replace(/[+#!?]/g, '');
const PASS_SCORE = 70;

export default function LessonPlayer() {
  const { lessonId = '' } = useParams();
  const found = findLesson(lessonId);
  const navigate = useNavigate();
  const { data, saveLessonStep, completeLesson } = useProgress();
  useStudyTimer(true);

  const saved = data.lessons[lessonId];
  const [index, setIndex] = useState(() => (saved && !saved.completed ? Math.min(saved.step, (found?.lesson.steps.length ?? 1) - 1) : 0));
  const [stepDone, setStepDone] = useState(false);
  const [results, setResults] = useState<Record<number, boolean>>({});
  const [finished, setFinished] = useState(false);
  const [finalScore, setFinalScore] = useState(0);

  useEffect(() => {
    if (found && !finished) saveLessonStep(lessonId, index);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!found) {
    return (
      <div className="card p-8 text-center">
        <p>Không tìm thấy bài học.</p>
        <Link to="/learn" className="btn-primary mt-4">Về trang Learn</Link>
      </div>
    );
  }
  const { lesson, chapter } = found;
  const step = lesson.steps[index];
  const gradable = lesson.steps.map((s, i) => (s.type === 'task' || s.type === 'quiz' ? i : -1)).filter((i) => i >= 0);
  const nextL = nextLesson(lesson.id);

  const markResult = (firstTry: boolean) => {
    setResults((r) => (index in r ? r : { ...r, [index]: firstTry }));
    setStepDone(true);
  };

  const goNext = () => {
    if (index + 1 < lesson.steps.length) {
      setIndex(index + 1);
      setStepDone(false);
    } else {
      const correct = gradable.filter((i) => results[i]).length;
      const score = gradable.length ? Math.round((correct / gradable.length) * 100) : 100;
      const passed = !lesson.exam || score >= PASS_SCORE;
      setFinalScore(score);
      completeLesson(lesson.id, score, lesson.skill, passed);
      playSound(passed ? 'success' : 'error', data.settings.sound);
      setFinished(true);
    }
  };

  const restart = () => {
    setIndex(0);
    setResults({});
    setStepDone(false);
    setFinished(false);
  };

  if (finished) {
    const passed = !lesson.exam || finalScore >= PASS_SCORE;
    return (
      <div className="max-w-xl mx-auto card p-8 text-center animate-pop">
        <div className="text-6xl mb-3">{passed ? (finalScore === 100 ? '🏆' : '🎉') : '📚'}</div>
        <h2 className="h-title">{passed ? 'Hoàn thành bài học!' : 'Chưa đạt – hãy thử lại'}</h2>
        <p className="text-[#5f6f66] mt-2">{lesson.title}</p>
        <div className="my-6">
          <div className="text-5xl font-bold text-forest-800">{finalScore}%</div>
          <div className="text-sm text-[#6b7a72]">
            Đúng ngay lần đầu: {gradable.filter((i) => results[i]).length}/{gradable.length}
            {lesson.exam && ` · Điểm đạt: ${PASS_SCORE}%`}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 justify-center">
          {passed && nextL && (
            <button className="btn-primary" onClick={() => navigate(`/learn/${nextL.id}`)}>
              Bài tiếp theo: {nextL.title} →
            </button>
          )}
          <button className="btn-ghost" onClick={restart}>Làm lại</button>
          <Link to="/learn" className="btn-ghost">Về lộ trình</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <Link to="/learn" className="text-xs font-semibold text-forest-600 hover:underline">← {LEVEL_META[chapter.level].vi} · {chapter.title}</Link>
          <h1 className="font-serif text-2xl font-bold text-forest-900 mt-1">
            {lesson.exam && <span className="chip bg-wood-100 text-wood-700 mr-2 align-middle">Bài kiểm tra</span>}
            {lesson.title}
          </h1>
        </div>
        <div className="w-full sm:w-64">
          <div className="flex justify-between text-xs text-[#6b7a72] mb-1">
            <span>Bước {index + 1}/{lesson.steps.length}</span>
            <span>{Math.round((index / lesson.steps.length) * 100)}%</span>
          </div>
          <ProgressBar value={((index + (stepDone ? 1 : 0)) / lesson.steps.length) * 100} />
        </div>
      </div>
      <StepView key={`${lesson.id}-${index}`} step={step} onComplete={markResult} done={stepDone} onNext={goNext} isLast={index + 1 === lesson.steps.length} />
      <div className="flex justify-between mt-4">
        <button className="btn-ghost btn-sm" disabled={index === 0} onClick={() => { setIndex(index - 1); setStepDone(true); }}>← Bước trước</button>
      </div>
    </div>
  );
}

interface StepProps {
  step: Step;
  done: boolean;
  onComplete: (firstTry: boolean) => void;
  onNext: () => void;
  isLast: boolean;
}

function StepView(props: StepProps) {
  const { step } = props;
  if (step.type === 'info') return <InfoView {...props} />;
  if (step.type === 'demo') return <DemoView {...props} step={step} />;
  if (step.type === 'quiz') return <QuizView {...props} step={step} />;
  return <TaskView {...props} step={step} />;
}

function Shell({ board, children }: { board?: React.ReactNode; children: React.ReactNode }) {
  if (!board) return <div className="max-w-2xl mx-auto card p-6 animate-pop">{children}</div>;
  return (
    <div className="grid lg:grid-cols-[minmax(0,560px)_1fr] gap-6 items-start animate-pop">
      <div className="w-full max-w-[560px] mx-auto">{board}</div>
      <div className="card p-5 lg:sticky lg:top-6">{children}</div>
    </div>
  );
}

function NextButton({ onNext, isLast, disabled }: { onNext: () => void; isLast: boolean; disabled?: boolean }) {
  return (
    <button className="btn-primary w-full mt-4 py-3" onClick={onNext} disabled={disabled}>
      {isLast ? 'Hoàn thành bài học ✓' : 'Tiếp tục →'}
    </button>
  );
}

function Text({ text }: { text: string }) {
  return <div className="text-[15px] leading-relaxed text-[#2c3a33] whitespace-pre-line">{text}</div>;
}

function InfoView({ step, onComplete, onNext, isLast }: StepProps) {
  const s = step as Extract<Step, { type: 'info' }>;
  useEffect(() => onComplete(true), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Shell board={s.fen && <Board id="lesson" fen={s.fen} arrows={s.arrows} highlights={s.highlights} showMovesFrom={s.showMovesFrom} orientation={s.orientation} />}>
      {s.title && <h2 className="font-serif text-xl font-bold text-forest-900 mb-2">{s.title}</h2>}
      <Text text={s.text} />
      <NextButton onNext={onNext} isLast={isLast} />
    </Shell>
  );
}

function DemoView({ step, onComplete, onNext, isLast }: StepProps & { step: DemoStep }) {
  const positions = useMemo(() => {
    const out: { fen: string; last: [string, string] | null; san: string | null }[] = [{ fen: step.fen, last: null, san: null }];
    let fen = step.fen;
    for (const san of step.moves) {
      const c = new Chess(fen);
      const m = c.move(san);
      fen = step.free ? withTurn(c.fen(), m.color) : c.fen();
      out.push({ fen, last: [m.from, m.to], san: m.san });
    }
    return out;
  }, [step]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    if (i >= positions.length - 1) {
      setPlaying(false);
      onComplete(true);
      return;
    }
    const t = setTimeout(() => setI((x) => x + 1), i === 0 ? 900 : 1300);
    return () => clearTimeout(t);
  }, [i, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const caption = i > 0 ? step.captions?.[i - 1] : '';
  const sans = positions.slice(1).map((p) => p.san!);
  return (
    <Shell board={<Board id="demo" fen={positions[i].fen} lastMove={positions[i].last} orientation={step.orientation} />}>
      {step.title && <h2 className="font-serif text-xl font-bold text-forest-900 mb-2">{step.title}</h2>}
      <Text text={step.text} />
      <div className="mt-4 rounded-xl bg-[#f7f4ec] p-3 min-h-[64px]">
        <div className="font-mono text-sm text-forest-800">{step.free ? sans.slice(0, i).join(' → ') : formatLine(step.fen, sans.slice(0, i))}</div>
        {caption && <div className="text-sm text-[#5f6f66] mt-1">💬 {caption}</div>}
      </div>
      <div className="flex gap-2 mt-3">
        <button className="btn-ghost btn-sm" onClick={() => { setPlaying(false); setI(Math.max(0, i - 1)); }} disabled={i === 0}>◀</button>
        <button className="btn-ghost btn-sm" onClick={() => { if (i >= positions.length - 1) setI(0); setPlaying(!playing || i >= positions.length - 1); }}>
          {playing ? '❚❚ Tạm dừng' : i >= positions.length - 1 ? '⟲ Xem lại' : '▶ Phát'}
        </button>
        <button className="btn-ghost btn-sm" onClick={() => { setPlaying(false); setI(Math.min(positions.length - 1, i + 1)); if (i + 1 >= positions.length - 1) onComplete(true); }} disabled={i >= positions.length - 1}>▶</button>
      </div>
      <NextButton onNext={onNext} isLast={isLast} />
    </Shell>
  );
}

function QuizView({ step, onComplete, onNext, isLast, done }: StepProps & { step: QuizStep }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [wrongs, setWrongs] = useState<number[]>([]);
  const correct = picked === step.answer;
  const pick = (i: number) => {
    if (correct) return;
    setPicked(i);
    if (i === step.answer) {
      onComplete(wrongs.length === 0);
      playSound('success', true);
    } else {
      setWrongs((w) => [...w, i]);
    }
  };
  return (
    <Shell board={step.fen && <Board id="quiz" fen={step.fen} arrows={step.arrows} highlights={step.highlights} orientation={step.orientation} />}>
      <div className="label mb-1">Câu hỏi</div>
      <h2 className="text-lg font-semibold text-forest-900 mb-4">{step.question}</h2>
      <div className="space-y-2">
        {step.options.map((o, i) => {
          const isWrong = wrongs.includes(i);
          const isRight = correct && i === step.answer;
          return (
            <button
              key={i}
              onClick={() => pick(i)}
              disabled={isWrong}
              className={`w-full text-left rounded-xl border px-4 py-3 text-sm transition ${isRight ? 'border-forest-500 bg-forest-50 font-semibold' : isWrong ? 'border-red-200 bg-red-50 text-red-700' : 'border-[#e6dfd2] hover:border-forest-400 hover:bg-[#fbfaf6]'}`}
            >
              <span className="font-bold mr-2">{String.fromCharCode(65 + i)}.</span>
              {o}
              {isRight && ' ✓'}
              {isWrong && ' ✗'}
            </button>
          );
        })}
      </div>
      {wrongs.length > 0 && !correct && <p className="mt-3 text-sm text-red-700">Chưa đúng – hãy suy nghĩ lại và chọn đáp án khác.</p>}
      {correct && (
        <div className="mt-4 rounded-xl bg-forest-50 border border-forest-100 p-3 text-sm text-forest-900">
          <b>Giải thích:</b> {step.explanation}
        </div>
      )}
      <NextButton onNext={onNext} isLast={isLast} disabled={!correct && !done} />
    </Shell>
  );
}

type Feedback = { kind: 'ok' | 'bad' | 'info'; text: string } | null;

function TaskView({ step, onComplete, onNext, isLast, done }: StepProps & { step: TaskStep }) {
  const { data } = useProgress();
  const goal = step.goal;
  const playerColor = new Chess(step.fen).turn();
  const [fen, setFen] = useState(step.fen);
  const [played, setPlayed] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [mistakes, setMistakes] = useState(0);
  const [solved, setSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const revertTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (revertTimer.current) window.clearTimeout(revertTimer.current);
  }, []);

  const succeed = (extra?: string) => {
    setSolved(true);
    setFeedback({ kind: 'ok', text: (extra ? extra + ' ' : '') + step.success });
    playSound('success', data.settings.sound);
    onComplete(mistakes === 0 && !showHint);
  };

  const fail = (text: string, revertTo: string, resetPlayed?: Move[]) => {
    setMistakes((m) => m + 1);
    setFeedback({ kind: 'bad', text });
    playSound('error', data.settings.sound);
    setBusy(true);
    revertTimer.current = window.setTimeout(() => {
      setFen(revertTo);
      setLastMove(null);
      if (resetPlayed) setPlayed(resetPlayed);
      setBusy(false);
    }, 1100);
  };

  /** Giải thích chung cho nước sai, dựa trên luật cờ. */
  const genericWhy = (after: Chess, m: Move): string => {
    if (after.isStalemate()) return `${m.san} khiến đối phương hết nước đi – đó là HÒA (stalemate)!`;
    if (goal.kind === 'mate' && after.inCheck()) return `${m.san} là chiếu, nhưng Vua đối phương vẫn còn đường thoát hoặc có thể chặn/bắt.`;
    if (goal.kind === 'mate') return `${m.san} không chiếu Vua. Hãy tìm nước chiếu mà đối phương không thể thoát.`;
    return `${m.san} chưa phải đáp án.${step.hint ? ' Gợi ý: ' + step.hint : ''}`;
  };

  const onMove = (bm: BoardMove) => {
    if (solved || busy) return false;
    const before = fen;
    const c = new Chess(step.free ? withTurn(fen, playerColor) : fen);
    let m: Move;
    try {
      m = c.move(bm);
    } catch {
      return false;
    }
    if (step.free && m.captured === 'k') return false;
    playSound(soundForSan(m.san), data.settings.sound);
    const afterFen = step.free ? withTurn(c.fen(), playerColor) : c.fen();
    setFen(afterFen);
    setLastMove([m.from, m.to]);
    const newPlayed = [...played, m];

    switch (goal.kind) {
      case 'moves': {
        if (goal.accept.map(norm).includes(norm(m.san))) succeed();
        else fail(goal.wrong?.[norm(m.san)] ?? goal.wrong?.[m.san] ?? genericWhy(c, m), before);
        return true;
      }
      case 'mate': {
        if (c.isCheckmate()) succeed(`${m.san}#!`);
        else fail(genericWhy(c, m), before);
        return true;
      }
      case 'castle': {
        const ok = (m.flags.includes('k') || m.flags.includes('q')) && (!goal.side || m.flags.includes(goal.side));
        if (ok) succeed();
        else fail(m.flags.includes('k') || m.flags.includes('q') ? 'Đây là nhập thành, nhưng chưa đúng cánh được yêu cầu.' : `${m.san} không phải nước nhập thành. Hãy kéo Vua đi 2 ô về phía Xe.`, before);
        return true;
      }
      case 'promote': {
        if (m.promotion && (!goal.piece || m.promotion === goal.piece)) succeed();
        else fail(m.promotion ? `Bạn đã phong thành ${m.promotion.toUpperCase()}, hãy chọn quân khác phù hợp hơn.` : 'Hãy đưa Tốt đến hàng cuối để phong cấp.', before);
        return true;
      }
      case 'en-passant': {
        if (m.flags.includes('e')) succeed();
        else fail(`${m.san} không phải bắt tốt qua đường. Tốt của bạn đi chéo vào ô trống phía sau Tốt đối phương.`, before);
        return true;
      }
      case 'capture-all': {
        const enemy = c.board().flat().filter((p) => p && p.color !== playerColor && p.type !== 'k').length;
        setPlayed(newPlayed);
        if (enemy === 0) succeed(`Hoàn thành trong ${newPlayed.length} nước.`);
        else if (goal.maxMoves && newPlayed.length >= goal.maxMoves) fail(`Đã dùng hết ${goal.maxMoves} nước mà vẫn còn quân. Thử lại từ đầu!`, step.fen, []);
        else if (!m.captured) setFeedback({ kind: 'info', text: `${m.san} – không bắt được quân nào. Bạn còn ${(goal.maxMoves ?? 99) - newPlayed.length} nước.` });
        else setFeedback({ kind: 'info', text: `Tốt! Còn ${enemy} quân cần bắt.` });
        return true;
      }
      case 'reach': {
        setPlayed(newPlayed);
        if (m.to === goal.square) succeed();
        else if (goal.maxMoves && newPlayed.length >= goal.maxMoves) fail('Hết lượt – thử lại!', step.fen, []);
        return true;
      }
      case 'line': {
        const idx = played.length * 2;
        const consistent = goal.lines.filter((l) => played.every((pm, k) => norm(l[k * 2]) === norm(pm.san) || (k * 2 === l.length - 1)) && l.length > idx);
        const matching = consistent.filter((l) => norm(l[idx]) === norm(m.san) || (idx === l.length - 1 && l[idx].includes('#') && c.isCheckmate()));
        if (!matching.length) {
          fail(goal.wrong?.[norm(m.san)] ?? genericWhy(c, m), before);
          return true;
        }
        const line = matching[0];
        if (idx + 1 >= line.length || c.isCheckmate()) {
          setPlayed(newPlayed);
          succeed();
          return true;
        }
        // Đối phương đáp theo đường giải
        setPlayed(newPlayed);
        setBusy(true);
        setFeedback({ kind: 'info', text: `Đúng! ${m.san}. Đối phương đáp…` });
        window.setTimeout(() => {
          const c2 = new Chess(afterFen);
          const reply = c2.move(line[idx + 1]);
          playSound(soundForSan(reply.san), data.settings.sound);
          setFen(c2.fen());
          setLastMove([reply.from, reply.to]);
          setFeedback({ kind: 'info', text: `Đối phương đi ${reply.san}. Đến lượt bạn.` });
          setBusy(false);
        }, 650);
        return true;
      }
      case 'engine': {
        setBusy(true);
        setFeedback({ kind: 'info', text: 'Stockfish đang chấm nước đi của bạn…' });
        const engine = getAnalysisEngine();
        (async () => {
          try {
            const best = await engine.analyze(before, { depth: 14 });
            let afterCp: number;
            if (c.isCheckmate()) afterCp = 100000;
            else if (c.isDraw()) afterCp = 0;
            else {
              const r = await engine.analyze(c.fen(), { depth: 13 });
              afterCp = -evalToCp(lineToWhiteEval(r.lines[0], 'w'));
            }
            const bestCp = evalToCp(lineToWhiteEval(best.lines[0], 'w'));
            const loss = Math.max(0, bestCp - afterCp);
            const bestSan = best.bestmove ? uciLineToSan(before, [best.bestmove])[0] : '?';
            const line = formatLine(before, uciLineToSan(before, best.lines[0]?.pv ?? [], 6));
            setBusy(false);
            if (loss <= goal.maxLoss || (bestCp > 9000 && afterCp > 9000)) {
              succeed(`Stockfish: nước của bạn ${m.san} chỉ kém nước tốt nhất ${loss >= 9000 ? 0 : loss} centipawn (nước số 1: ${bestSan}).`);
            } else {
              fail(`Stockfish: ${m.san} kém nước tốt nhất ${Math.min(loss, 9999)} centipawn. Nước tốt hơn là ${bestSan} (${line}).`, before);
            }
          } catch (e) {
            setBusy(false);
            setFeedback({ kind: 'bad', text: `Không chạy được Stockfish: ${String(e)}` });
          }
        })();
        return true;
      }
    }
    return true;
  };

  const hintSquare = useMemo(() => {
    if (!showHint) return null;
    try {
      const c = new Chess(step.free ? withTurn(fen, playerColor) : fen);
      let san: string | undefined;
      if (goal.kind === 'moves') san = goal.accept[0];
      else if (goal.kind === 'line') san = goal.lines[0][played.length * 2];
      else if (goal.kind === 'mate') san = c.moves({ verbose: true }).find((mv) => { const x = new Chess(c.fen()); x.move(mv.san); return x.isCheckmate(); })?.san;
      else if (goal.kind === 'castle') san = c.moves({ verbose: true }).find((mv) => mv.flags.includes(goal.side ?? 'k'))?.san;
      if (!san) return null;
      return c.move(san).from;
    } catch {
      return null;
    }
  }, [showHint, fen, played.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const showSolution = () => {
    setShowHint(true);
    setMistakes((m) => m + 1);
    let sol = '';
    if (goal.kind === 'moves') sol = goal.accept.join(' hoặc ');
    else if (goal.kind === 'line') sol = formatLine(step.fen, goal.lines[0]);
    else if (goal.kind === 'mate') {
      const c = new Chess(step.fen);
      sol = c.moves().filter((s) => s.includes('#')).join(', ');
    } else if (goal.kind === 'castle') sol = goal.side === 'q' ? 'O-O-O' : 'O-O';
    else if (goal.kind === 'en-passant') sol = new Chess(step.fen).moves({ verbose: true }).filter((m) => m.flags.includes('e')).map((m) => m.san).join(', ');
    else if (goal.kind === 'promote') sol = new Chess(step.fen).moves({ verbose: true }).filter((m) => m.promotion === (goal.piece ?? 'q')).map((m) => m.san).join(', ');
    else if (goal.kind === 'engine') {
      setFeedback({ kind: 'info', text: 'Stockfish đang tìm nước tốt nhất…' });
      getAnalysisEngine()
        .analyze(fen, { depth: 15 })
        .then((r) => setFeedback({ kind: 'info', text: `Lời giải của Stockfish: ${formatLine(fen, uciLineToSan(fen, r.lines[0]?.pv ?? [], 6))}` }));
      return;
    } else sol = step.hint ?? '';
    setFeedback({ kind: 'info', text: `Lời giải: ${sol}. Hãy tự đi lại nước này trên bàn cờ.` });
  };

  const orientation = step.orientation ?? (playerColor === 'w' ? 'white' : 'black');

  return (
    <Shell
      board={
        <Board id="task" fen={fen} orientation={orientation} movable={solved ? 'none' : playerColor} free={step.free} onMove={onMove} lastMove={lastMove} arrows={step.arrows} highlights={step.highlights} hintSquare={hintSquare} />
      }
    >
      {step.title && <h2 className="font-serif text-xl font-bold text-forest-900 mb-2">{step.title}</h2>}
      <div className="label mb-1">Bài tập · {playerColor === 'w' ? 'Trắng' : 'Đen'} đi{step.free ? ' (chế độ luyện tập: chỉ bạn đi)' : ''}</div>
      <Text text={step.text} />
      {feedback && (
        <div
          className={`mt-4 rounded-xl p-3 text-sm animate-pop ${feedback.kind === 'ok' ? 'bg-forest-50 border border-forest-200 text-forest-900' : feedback.kind === 'bad' ? 'bg-red-50 border border-red-200 text-red-800' : 'bg-wood-50 border border-wood-200 text-[#5a4630]'}`}
        >
          {feedback.kind === 'ok' ? '✓ ' : feedback.kind === 'bad' ? '✗ ' : ''}
          {feedback.text}
        </div>
      )}
      {!solved && (
        <div className="flex flex-wrap gap-2 mt-4">
          {step.hint && (
            <button className="btn-ghost btn-sm" onClick={() => { setShowHint(true); setFeedback({ kind: 'info', text: `Gợi ý: ${step.hint}` }); }}>💡 Gợi ý</button>
          )}
          <button className="btn-ghost btn-sm" onClick={showSolution}>👁 Xem lời giải</button>
          <button className="btn-ghost btn-sm" onClick={() => { setFen(step.fen); setPlayed([]); setLastMove(null); setFeedback(null); }}>⟲ Đặt lại</button>
        </div>
      )}
      <NextButton onNext={onNext} isLast={isLast} disabled={!solved && !done} />
    </Shell>
  );
}
