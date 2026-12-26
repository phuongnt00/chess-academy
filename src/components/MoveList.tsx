import { useEffect, useRef } from 'react';
import { CLASS_META, type MoveClass } from '../lib/analysis';

interface Props {
  sans: string[];
  /** số nước đang xem (0 = thế ban đầu) */
  current: number;
  onSelect?: (ply: number) => void;
  classes?: (MoveClass | undefined)[];
  startMoveNumber?: number;
  startsWithBlack?: boolean;
}

export default function MoveList({ sans, current, onSelect, classes, startMoveNumber = 1, startsWithBlack = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Chỉ cuộn bên trong khung biên bản – không dùng scrollIntoView vì nó kéo cả trang
    const box = ref.current;
    const el = box?.querySelector<HTMLElement>('[data-active="true"]');
    if (!box || !el) return;
    const top = el.offsetTop; // box là "relative" nên offsetTop tính theo khung
    const bottom = top + el.offsetHeight;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
  }, [current]);

  const rows: { no: number; w?: number; b?: number }[] = [];
  let idx = 0;
  let no = startMoveNumber;
  if (startsWithBlack && sans.length) {
    rows.push({ no, b: 0 });
    idx = 1;
    no++;
  }
  for (; idx < sans.length; idx += 2) {
    rows.push({ no, w: idx, b: idx + 1 < sans.length ? idx + 1 : undefined });
    no++;
  }

  const cell = (i: number | undefined) => {
    if (i === undefined) return <span />;
    const cls = classes?.[i];
    const meta = cls ? CLASS_META[cls] : null;
    const active = current === i + 1;
    return (
      <button
        data-active={active}
        onClick={() => onSelect?.(i + 1)}
        className={`text-left px-2 py-1 rounded-md font-mono text-[13px] flex items-center gap-1 ${active ? 'bg-forest-700 text-white' : 'hover:bg-forest-50 text-[#1c2b23]'}`}
      >
        {sans[i]}
        {meta && (
          <span className="text-[10px] font-bold" style={{ color: active ? '#fff' : meta.color }}>
            {meta.symbol}
          </span>
        )}
      </button>
    );
  };

  return (
    <div ref={ref} className="relative max-h-72 overflow-y-auto scroll-thin">
      {rows.length === 0 && <p className="text-sm text-[#8a978f] p-2">Chưa có nước đi nào.</p>}
      {rows.map((r) => (
        <div key={r.no} className="grid grid-cols-[2.2rem_1fr_1fr] items-center text-sm odd:bg-[#faf8f3]">
          <span className="text-xs text-[#8a978f] pl-2">{r.no}.</span>
          {r.w !== undefined ? cell(r.w) : <span className="px-2 text-[#8a978f]">…</span>}
          {cell(r.b)}
        </div>
      ))}
    </div>
  );
}
