import { evalToCp, type Eval } from '../lib/analysis';

/** Biểu đồ đánh giá theo từng nước (góc nhìn Trắng, giới hạn ±8). */
export default function EvalGraph({ evals, current, onSelect, height = 110 }: { evals: Eval[]; current: number; onSelect?: (ply: number) => void; height?: number }) {
  if (evals.length < 2) return null;
  const W = 600;
  const H = height;
  const clamp = (e: Eval) => Math.max(-800, Math.min(800, evalToCp(e)));
  const x = (i: number) => (i / (evals.length - 1)) * W;
  const y = (v: number) => H / 2 - (v / 800) * (H / 2 - 4);
  const pts = evals.map((e, i) => `${x(i)},${y(clamp(e))}`).join(' ');
  const area = `0,${H} ${pts} ${W},${H}`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full rounded-lg cursor-pointer bg-[#3a3a3a]"
      preserveAspectRatio="none"
      onClick={(ev) => {
        const r = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
        const i = Math.round(((ev.clientX - r.left) / r.width) * (evals.length - 1));
        onSelect?.(Math.max(0, Math.min(evals.length - 1, i)));
      }}
      role="img"
      aria-label="Biểu đồ đánh giá ván cờ"
    >
      <polygon points={area} fill="#f3efe6" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#9b9b9b" strokeWidth="1" strokeDasharray="4 4" />
      <line x1={x(current)} x2={x(current)} y1="0" y2={H} stroke="#2b7550" strokeWidth="2.5" />
    </svg>
  );
}
