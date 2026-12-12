import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import Board, { type BoardMove } from '../components/Board';
import MoveList from '../components/MoveList';
import { PageHeader, Segmented } from '../components/ui';
import { OPENINGS, type Opening } from '../data/openings';
import { useProgress } from '../state/ProgressContext';
import { useStudyTimer } from '../hooks/useStudyTimer';
import { playSound, soundForSan } from '../lib/sound';

export default function Openings() {
  useStudyTimer(true);
  const { data } = useProgress();
  const [filter, setFilter] = useState<'all' | 'w' | 'b'>('all');
  const [selected, setSelected] = useState<Opening>(OPENINGS[0]);
  const [mode, setMode] = useState<'explore' | 'train'>('explore');

  const families = useMemo(() => {
    const map = new Map<string, Opening[]>();
    OPENINGS.filter((o) => filter === 'all' || o.side === filter).forEach((o) => map.set(o.family, [...(map.get(o.family) ?? []), o]));
    return [...map.entries()];
  }, [filter]);

  return (
    <div>
      <PageHeader title="Thư viện khai cuộc" subtitle="Khám phá ý tưởng từng nước đi, sau đó luyện tập cho đến khi thuộc lòng – máy sẽ đi phía đối phương." />
      <div className="grid xl:grid-cols-[280px_1fr] gap-5 items-start">
        <div className="card p-3 xl:sticky xl:top-6 max-h-[80vh] overflow-auto scroll-thin">
          <div className="mb-3">
            <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Tất cả' }, { value: 'w', label: 'Cho Trắng' }, { value: 'b', label: 'Cho Đen' }]} />
          </div>
          {families.map(([fam, list]) => (
            <div key={fam} className="mb-3">
              <div className="label px-2 mb-1">{fam}</div>
              {list.map((o) => {
                const p = data.openings[o.id];
                return (
                  <button
                    key={o.id}
                    onClick={() => { setSelected(o); setMode('explore'); }}
                    className={`w-full text-left rounded-lg px-2 py-2 text-sm transition ${selected.id === o.id ? 'bg-forest-700 text-white' : 'hover:bg-forest-50'}`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{o.name}</span>
                      {p?.perfect ? <span title="Đã thuộc">✓</span> : null}
                    </div>
                    <div className={`text-[11px] ${selected.id === o.id ? 'text-forest-100' : 'text-[#8a978f]'}`}>{o.eco} · {o.side === 'w' ? 'Trắng' : 'Đen'} · {o.moves.length} nước</div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="font-serif text-2xl font-bold text-forest-900">{selected.name}</h2>
              <p className="text-sm text-[#5f6f66] max-w-2xl">{selected.description}</p>
            </div>
            <Segmented value={mode} onChange={setMode} options={[{ value: 'explore', label: '🔎 Khám phá' }, { value: 'train', label: '🎯 Luyện tập' }]} />
          </div>
          {mode === 'explore' ? <Explorer key={selected.id} opening={selected} /> : <Trainer key={selected.id + 'train'} opening={selected} />}
        </div>
      </div>
    </div>
  );
}

function positionsOf(o: Opening) {
  const c = new Chess();
  const out = [{ fen: c.fen(), last: null as [string, string] | null }];
  for (const mv of o.moves) {
    const m = c.move(mv.san);
    out.push({ fen: c.fen(), last: [m.from, m.to] });
  }
  return out;
}

function Explorer({ opening }: { opening: Opening }) {
  const positions = useMemo(() => positionsOf(opening), [opening]);
  const [i, setI] = useState(0);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((x) => Math.min(positions.length - 1, x + 1));
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [positions.length]);
  const comment = i > 0 ? opening.moves[i - 1].comment : null;
  return (
    <div className="grid lg:grid-cols-[minmax(0,540px)_1fr] gap-5 items-start">
      <div className="w-full max-w-[540px] mx-auto">
        <Board id="opening" fen={positions[i].fen} lastMove={positions[i].last} orientation={opening.side === 'w' ? 'white' : 'black'} />
        <div className="flex justify-center gap-2 mt-3">
          <button className="btn-ghost btn-sm" onClick={() => setI(0)}>⏮</button>
          <button className="btn-ghost btn-sm" onClick={() => setI(Math.max(0, i - 1))}>◀</button>
          <button className="btn-ghost btn-sm" onClick={() => setI(Math.min(positions.length - 1, i + 1))}>▶</button>
          <button className="btn-ghost btn-sm" onClick={() => setI(positions.length - 1)}>⏭</button>
        </div>
      </div>
      <div className="space-y-4">
        <div className="card p-4 min-h-[90px]">
          <div className="label mb-1">{i === 0 ? 'Thế cờ ban đầu' : `Nước ${Math.ceil(i / 2)}${i % 2 ? '.' : '…'} ${opening.moves[i - 1].san}`}</div>
          <p className="text-sm text-[#2c3a33]">{comment ?? (i === 0 ? 'Dùng ◀ ▶ hoặc phím mũi tên để duyệt từng nước.' : 'Nước đi theo lý thuyết.')}</p>
        </div>
        <div className="card p-3">
          <MoveList sans={opening.moves.map((m) => m.san)} current={i} onSelect={setI} />
        </div>
        <div className="card p-4">
          <div className="label mb-2">Ý tưởng chính</div>
          <ul className="text-sm space-y-1 list-disc pl-5 text-[#2c3a33]">
            {opening.ideas.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Trainer({ opening }: { opening: Opening }) {
  const { data, recordOpening } = useProgress();
  const positions = useMemo(() => positionsOf(opening), [opening]);
  const side = opening.side;
  const [ply, setPly] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad' | 'info'; text: string } | null>(null);
  const [done, setDone] = useState(false);
  const [round, setRound] = useState(0);

  // Máy đi nước của đối phương
  useEffect(() => {
    if (done || ply >= opening.moves.length) return;
    const turn = new Chess(positions[ply].fen).turn();
    if (turn === side) return;
    const t = setTimeout(() => {
      playSound(soundForSan(opening.moves[ply].san), data.settings.sound);
      setPly(ply + 1);
    }, 550);
    return () => clearTimeout(t);
  }, [ply, done, round]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!done && ply >= opening.moves.length) {
      setDone(true);
      recordOpening(opening.id, mistakes === 0);
      playSound('success', data.settings.sound);
      setMsg({ kind: 'ok', text: mistakes === 0 ? 'Hoàn hảo! Bạn đã đi đúng toàn bộ biến.' : `Hoàn thành với ${mistakes} lỗi. Luyện lại để đạt "thuộc lòng".` });
    }
  }, [ply]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (bm: BoardMove) => {
    if (done || ply >= opening.moves.length) return false;
    const c = new Chess(positions[ply].fen);
    let m;
    try {
      m = c.move(bm);
    } catch {
      return false;
    }
    const expected = opening.moves[ply];
    if (m.san === expected.san) {
      playSound(soundForSan(m.san), data.settings.sound);
      setMsg({ kind: 'ok', text: `✓ ${m.san}${expected.comment ? ' – ' + expected.comment : ''}` });
      setPly(ply + 1);
      return true;
    }
    setMistakes((x) => x + 1);
    playSound('error', data.settings.sound);
    setMsg({ kind: 'bad', text: `${m.san} không theo lý thuyết của biến này. Nước chính là ${expected.san}${expected.comment ? ': ' + expected.comment : '.'}` });
    return false;
  };

  const restart = () => {
    setPly(0);
    setMistakes(0);
    setMsg(null);
    setDone(false);
    setRound((r) => r + 1);
  };

  const stats = data.openings[opening.id];
  return (
    <div className="grid lg:grid-cols-[minmax(0,540px)_1fr] gap-5 items-start">
      <div className="w-full max-w-[540px] mx-auto">
        <Board id="opening-train" fen={positions[ply].fen} lastMove={positions[ply].last} orientation={side === 'w' ? 'white' : 'black'} movable={done ? 'none' : side} onMove={onMove} />
      </div>
      <div className="space-y-4">
        <div className="card p-4">
          <div className="label mb-1">Bạn cầm quân {side === 'w' ? 'Trắng' : 'Đen'}</div>
          <p className="text-sm">Đi đúng các nước của biến <b>{opening.name}</b>. Tiến độ: {ply}/{opening.moves.length} · Lỗi: {mistakes}</p>
          {msg && (
            <div className={`mt-3 rounded-xl p-3 text-sm ${msg.kind === 'ok' ? 'bg-forest-50 text-forest-900' : msg.kind === 'bad' ? 'bg-red-50 text-red-800' : 'bg-wood-50'}`}>{msg.text}</div>
          )}
          <div className="flex gap-2 mt-3">
            <button className="btn-ghost btn-sm" onClick={restart}>⟲ Luyện lại</button>
            {!done && (
              <button
                className="btn-ghost btn-sm"
                onClick={() => {
                  const e = opening.moves[ply];
                  if (e) setMsg({ kind: 'info', text: `Gợi ý: ${e.san}${e.comment ? ' – ' + e.comment : ''}` });
                  setMistakes((x) => x + 1);
                }}
              >
                💡 Gợi ý
              </button>
            )}
          </div>
        </div>
        <div className="card p-3">
          <MoveList sans={opening.moves.slice(0, ply).map((m) => m.san)} current={ply} />
        </div>
        {stats && <div className="text-xs text-[#6b7a72]">Đã luyện {stats.practiced} lần · {stats.perfect} lần không lỗi</div>}
      </div>
    </div>
  );
}
