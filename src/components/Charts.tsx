/** Biểu đồ SVG nhẹ, không phụ thuộc thư viện. */

export function LineChart({ series, height = 180, yLabel }: { series: { name: string; color: string; points: { x: number; y: number }[] }[]; height?: number; yLabel?: string }) {
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return <div className="h-[120px] flex items-center justify-center text-sm text-[#8a978f]">Chưa đủ dữ liệu để vẽ biểu đồ.</div>;
  const W = 600;
  const H = height;
  const pad = { l: 40, r: 10, t: 10, b: 22 };
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs) || xmin + 1;
  let ymin = Math.min(...ys);
  let ymax = Math.max(...ys);
  if (ymax - ymin < 40) {
    ymin -= 20;
    ymax += 20;
  }
  const sx = (x: number) => pad.l + ((x - xmin) / (xmax - xmin || 1)) * (W - pad.l - pad.r);
  const sy = (y: number) => pad.t + (1 - (y - ymin) / (ymax - ymin)) * (H - pad.t - pad.b);
  const ticks = 4;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={yLabel}>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = ymin + ((ymax - ymin) * i) / ticks;
        return (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(v)} y2={sy(v)} stroke="#eee8dc" />
            <text x={pad.l - 6} y={sy(v) + 4} fontSize="10" textAnchor="end" fill="#8a978f">{Math.round(v)}</text>
          </g>
        );
      })}
      {series.map((s) =>
        s.points.length ? (
          <g key={s.name}>
            <polyline fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" points={s.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ')} />
            {s.points.length < 40 && s.points.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3" fill={s.color} />)}
          </g>
        ) : null,
      )}
    </svg>
  );
}

export function BarChart({ bars, height = 160, unit = '' }: { bars: { label: string; value: number; color?: string }[]; height?: number; unit?: string }) {
  const W = 600;
  const H = height;
  const pad = { l: 8, r: 8, t: 16, b: 22 };
  const max = Math.max(1, ...bars.map((b) => b.value));
  const bw = (W - pad.l - pad.r) / bars.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      {bars.map((b, i) => {
        const h = (b.value / max) * (H - pad.t - pad.b);
        const x = pad.l + i * bw + bw * 0.15;
        const y = H - pad.b - h;
        return (
          <g key={i}>
            <rect x={x} y={y} width={bw * 0.7} height={Math.max(h, b.value ? 2 : 0)} rx="4" fill={b.color ?? '#2b7550'} />
            {b.value > 0 && <text x={x + bw * 0.35} y={y - 4} fontSize="10" textAnchor="middle" fill="#4c5c53">{b.value}{unit}</text>}
            <text x={x + bw * 0.35} y={H - 6} fontSize="10" textAnchor="middle" fill="#8a978f">{b.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function Donut({ parts, size = 140 }: { parts: { label: string; value: number; color: string }[]; size?: number }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg viewBox="0 0 140 140" width={size} height={size}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#efe9dd" strokeWidth="18" />
      {total > 0 &&
        parts.map((p) => {
          const len = (p.value / total) * c;
          const el = <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="18" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
          off += len;
          return el;
        })}
      <text x="70" y="68" textAnchor="middle" fontSize="22" fontWeight="700" fill="#123a28">{total}</text>
      <text x="70" y="86" textAnchor="middle" fontSize="10" fill="#8a978f">ván</text>
    </svg>
  );
}
