import { Link } from 'react-router-dom';
import { BarChart, Donut, LineChart } from '../components/Charts';
import { PageHeader, ProgressBar, Stat } from '../components/ui';
import { ALL_CHAPTERS, LEVEL_META, SKILL_META, type LevelId, type SkillKey } from '../data/lessons';
import { BADGES } from '../data/badges';
import { useProgress } from '../state/ProgressContext';
import { computeStreak, longestStreak, todayKey } from '../lib/rating';

export default function Progress() {
  const { data } = useProgress();
  const ai = data.games.filter((g) => g.mode === 'ai');
  const w = ai.filter((g) => g.outcome === 'win').length;
  const l = ai.filter((g) => g.outcome === 'loss').length;
  const d = ai.filter((g) => g.outcome === 'draw').length;
  const activeDays = Object.keys(data.studySeconds).filter((k) => data.studySeconds[k] >= 60);
  const totalMin = Math.round(Object.values(data.studySeconds).reduce((a, b) => a + b, 0) / 60);

  const days = Array.from({ length: 14 }, (_, i) => {
    const dt = new Date();
    dt.setDate(dt.getDate() - (13 - i));
    const k = todayKey(dt);
    return { label: `${dt.getDate()}/${dt.getMonth() + 1}`, value: Math.round((data.studySeconds[k] ?? 0) / 60) };
  });

  const play = data.ratingHistory.filter((r) => r.kind === 'play').map((r, i) => ({ x: i, y: r.rating }));
  const puzzle = data.ratingHistory.filter((r) => r.kind === 'puzzle').map((r, i) => ({ x: i, y: r.rating }));
  const accGames = [...data.games].reverse().filter((g) => g.accuracy);
  const accPts = accGames.map((g, i) => ({ x: i, y: g.accuracy![g.playerColor] }));
  const avgAcc = accGames.length ? Math.round((accGames.reduce((a, g) => a + g.accuracy![g.playerColor], 0) / accGames.length) * 10) / 10 : null;
  const pAtt = data.puzzleAttempts.length;
  const pOk = data.puzzleAttempts.filter((a) => a.solved).length;

  // Tỷ lệ giải puzzle theo chủ đề
  const themeStats = new Map<string, { ok: number; total: number }>();
  data.puzzleAttempts.forEach((a) => a.themes.forEach((t) => {
    const s = themeStats.get(t) ?? { ok: 0, total: 0 };
    s.total++;
    if (a.solved) s.ok++;
    themeStats.set(t, s);
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Tiến độ" subtitle="Mọi số liệu được tính từ hoạt động thật của bạn: ván đấu, puzzle, bài học và thời gian học." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Elo đấu cờ" value={data.playRating} sub={`${ai.length} ván với AI`} />
        <Stat label="Rating puzzle" value={data.puzzleRating} sub={`${pOk}/${pAtt} lần giải đúng`} />
        <Stat label="Độ chính xác TB" value={avgAcc !== null ? `${avgAcc}%` : '—'} sub={`${accGames.length} ván đã phân tích`} />
        <Stat label="Thời gian học" value={`${Math.floor(totalMin / 60)}h ${totalMin % 60}m`} sub={`🔥 Chuỗi ${computeStreak(activeDays)} ngày · dài nhất ${longestStreak(activeDays)}`} />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="card p-5 lg:col-span-2">
          <div className="label mb-2">Biểu đồ tiến bộ – Elo</div>
          <div className="flex gap-4 text-xs mb-2">
            <span className="flex items-center gap-1"><i className="w-3 h-3 rounded-full bg-forest-600 inline-block" /> Đấu cờ</span>
            <span className="flex items-center gap-1"><i className="w-3 h-3 rounded-full bg-wood-500 inline-block" /> Puzzle</span>
          </div>
          <LineChart series={[{ name: 'Đấu cờ', color: '#1f5d3f', points: play }, { name: 'Puzzle', color: '#a8743a', points: puzzle }]} yLabel="Elo" />
        </div>
        <div className="card p-5">
          <div className="label mb-2">Kết quả với AI</div>
          <div className="flex items-center gap-4">
            <Donut parts={[{ label: 'Thắng', value: w, color: '#1f5d3f' }, { label: 'Hòa', value: d, color: '#c08f52' }, { label: 'Thua', value: l, color: '#c94a4a' }]} />
            <div className="space-y-2 text-sm">
              <div><b className="text-forest-700">{w}</b> thắng</div>
              <div><b className="text-wood-600">{d}</b> hòa</div>
              <div><b className="text-red-700">{l}</b> thua</div>
              <div className="text-xs text-[#6b7a72]">{ai.length ? Math.round((w / ai.length) * 100) : 0}% tỉ lệ thắng</div>
            </div>
          </div>
          <div className="mt-3 text-xs text-[#6b7a72]">Ván hai người: {data.games.length - ai.length}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <div className="label mb-2">Thời gian học 14 ngày qua (phút)</div>
          <BarChart bars={days.map((x) => ({ ...x, color: x.value ? '#2b7550' : '#e7e1d5' }))} />
        </div>
        <div className="card p-5">
          <div className="label mb-2">Độ chính xác theo ván (đã phân tích)</div>
          <LineChart series={[{ name: 'Accuracy', color: '#2b7550', points: accPts }]} height={160} />
          {!accGames.length && <p className="text-xs text-[#6b7a72]">Phân tích một ván ở mục <Link to="/analysis" className="underline">Analysis</Link> để thấy độ chính xác.</p>}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <div className="label mb-3">Elo theo kỹ năng</div>
          <div className="space-y-3">
            {(Object.keys(SKILL_META) as SkillKey[]).map((k) => (
              <div key={k}>
                <div className="flex justify-between text-sm mb-1">
                  <span>{SKILL_META[k].icon} {SKILL_META[k].name}</span>
                  <b>{data.skills[k]}</b>
                </div>
                <ProgressBar value={((data.skills[k] - 400) / 2000) * 100} />
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#8a978f] mt-3">Chiến thuật/Tính toán/Tàn cuộc cập nhật theo công thức Elo khi giải puzzle; Luật, Chiến lược, Khai cuộc tăng khi hoàn thành bài học và luyện khai cuộc.</p>
        </div>
        <div className="card p-5">
          <div className="label mb-3">Lộ trình học</div>
          {(Object.keys(LEVEL_META) as LevelId[]).map((lv) => {
            const ls = ALL_CHAPTERS.filter((c) => c.level === lv).flatMap((c) => c.lessons);
            const dn = ls.filter((x) => data.lessons[x.id]?.completed).length;
            return (
              <div key={lv} className="mb-3">
                <div className="flex justify-between text-sm mb-1"><span>{LEVEL_META[lv].name}</span><span>{dn}/{ls.length}</span></div>
                <ProgressBar value={(dn / ls.length) * 100} color={LEVEL_META[lv].color} />
              </div>
            );
          })}
          <div className="label mt-5 mb-2">Puzzle theo chủ đề</div>
          {themeStats.size === 0 && <p className="text-sm text-[#6b7a72]">Chưa có dữ liệu.</p>}
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[...themeStats.entries()].map(([t, s]) => (
              <div key={t} className="rounded-lg bg-[#f7f4ec] p-2 flex justify-between"><span>{t}</span><b>{Math.round((s.ok / s.total) * 100)}% ({s.total})</b></div>
            ))}
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="label mb-3">Huy hiệu & thành tích</div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BADGES.map((b) => {
            const at = data.badges[b.id];
            return (
              <div key={b.id} className={`flex items-center gap-3 rounded-xl p-3 border ${at ? 'border-wood-200 bg-wood-50' : 'border-[#efe9dd] opacity-60'}`}>
                <span className={`text-3xl ${at ? '' : 'grayscale'}`}>{b.icon}</span>
                <div>
                  <div className="font-semibold text-sm">{b.name}</div>
                  <div className="text-xs text-[#6b7a72]">{b.description}</div>
                  {at && <div className="text-[11px] text-wood-700 mt-0.5">Đạt ngày {new Date(at).toLocaleDateString('vi-VN')}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
