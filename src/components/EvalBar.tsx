import { evalToCp, formatEval, winPercent, type Eval } from '../lib/analysis';

/** Thanh đánh giá dọc (góc nhìn Trắng). */
export default function EvalBar({ evaluation, orientation = 'white', loading }: { evaluation: Eval | null; orientation?: 'white' | 'black'; loading?: boolean }) {
  const cp = evaluation ? evalToCp(evaluation) : 0;
  const white = evaluation ? winPercent(cp) : 50;
  const whitePct = evaluation?.mate !== undefined && evaluation.mate !== 0 ? (evaluation.mate > 0 ? 100 : 0) : evaluation?.mate === 0 ? (cp > 0 ? 100 : 0) : white;
  const label = evaluation ? formatEval(evaluation) : '…';
  const flipped = orientation === 'black';
  return (
    <div className="relative w-6 sm:w-7 self-stretch rounded-md overflow-hidden bg-[#2b2b2b] shadow-inner" title={`Đánh giá: ${label}`}>
      <div
        className="absolute left-0 right-0 bg-[#f6f4ee] transition-all duration-500"
        style={flipped ? { top: 0, height: `${whitePct}%` } : { bottom: 0, height: `${whitePct}%` }}
      />
      <div
        className={`absolute left-0 right-0 text-[9px] sm:text-[10px] font-bold text-center ${whitePct >= 50 !== flipped ? 'bottom-1 text-[#2b2b2b]' : 'top-1 text-white'}`}
      >
        {loading && !evaluation ? '…' : label.replace('+', '')}
      </div>
    </div>
  );
}
