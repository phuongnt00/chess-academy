import { Link } from 'react-router-dom';
import Board from '../components/Board';
import { ProgressBar, Stat } from '../components/ui';
import { ALL_LESSONS, findLesson, LEVEL_META, SKILL_META, type SkillKey } from '../data/lessons';
import { dailyPuzzle, THEME_META } from '../data/puzzles';
import { BADGES } from '../data/badges';
import { useProgress } from '../state/ProgressContext';
import { computeStreak, todayKey } from '../lib/rating';

export default function Dashboard() {
  const { data } = useProgress();
  const done = ALL_LESSONS.filter((l) => data.lessons[l.id]?.completed).length;
  const resume = data.lastLessonId && !data.lessons[data.lastLessonId]?.completed ? findLesson(data.lastLessonId) : null;
  const nextL = resume?.lesson ?? ALL_LESSONS.find((l) => !data.lessons[l.id]?.completed);
  const nextInfo = nextL ? findLesson(nextL.id) : null;
  const daily = dailyPuzzle();
  const dailyDone = !!data.dailySolved[todayKey()];
  const activeDays = Object.keys(data.studySeconds).filter((k) => data.studySeconds[k] >= 60);
  const streak = computeStreak(activeDays);
  const ai = data.games.filter((g) => g.mode === 'ai');
  const wins = ai.filter((g) => g.outcome === 'win').length;
  const todayMin = Math.round((data.studySeconds[todayKey()] ?? 0) / 60);
  const earned = BADGES.filter((b) => data.badges[b.id]);
  const hour = new Date().getHours();
  const greet = hour < 11 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-[#6b7a72]">{greet},</div>
        <h1 className="h-title">{data.displayName} 👋</h1>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Elo đấu cờ" value={data.playRating} sub={`${ai.length} ván với AI · ${wins} thắng`} icon="♞" />
        <Stat label="Rating puzzle" value={data.puzzleRating} sub={`${new Set(data.puzzleAttempts.filter((a) => a.solved).map((a) => a.id)).size} puzzle đã giải`} icon="✦" />
        <Stat label="Bài học" value={`${done}/${ALL_LESSONS.length}`} sub={<ProgressBar value={(done / ALL_LESSONS.length) * 100} className="mt-1" />} icon="📘" />
        <Stat label="Chuỗi ngày" value={`🔥 ${streak}`} sub={`Hôm nay: ${todayMin} phút học`} />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {nextL && nextInfo && (
            <Link to={`/learn/${nextL.id}`} className="card p-5 flex gap-4 items-center hover:shadow-lg transition bg-gradient-to-br from-forest-800 to-forest-600 text-white border-0">
              <div className="hidden sm:flex w-16 h-16 rounded-2xl bg-white/15 items-center justify-center text-4xl">♙</div>
              <div className="flex-1">
                <div className="text-xs uppercase tracking-wider text-forest-100/80 font-semibold">{resume ? 'Tiếp tục học' : 'Bài tiếp theo'} · {LEVEL_META[nextInfo.chapter.level].name}</div>
                <div className="font-serif text-xl font-bold">{nextL.title}</div>
                <div className="text-sm text-forest-100/80">{nextInfo.chapter.title} · {nextL.minutes} phút</div>
                {resume && <ProgressBar value={((data.lessons[nextL.id]?.step ?? 0) / nextL.steps.length) * 100} color="#d4b07c" className="mt-2 bg-white/20" />}
              </div>
              <span className="btn bg-wood-300 text-forest-900">Học ngay →</span>
            </Link>
          )}

          <div className="grid sm:grid-cols-3 gap-3">
            <Link to="/play" className="card p-4 hover:shadow-lg transition">
              <div className="text-3xl">🤖</div>
              <div className="font-semibold mt-2">Đấu với AI</div>
              <div className="text-xs text-[#6b7a72]">6 cấp độ Stockfish</div>
            </Link>
            <Link to="/openings" className="card p-4 hover:shadow-lg transition">
              <div className="text-3xl">📖</div>
              <div className="font-semibold mt-2">Luyện khai cuộc</div>
              <div className="text-xs text-[#6b7a72]">{Object.keys(data.openings).length} khai cuộc đã luyện</div>
            </Link>
            <Link to="/analysis" className="card p-4 hover:shadow-lg transition">
              <div className="text-3xl">🔍</div>
              <div className="font-semibold mt-2">Phân tích ván</div>
              <div className="text-xs text-[#6b7a72]">{data.analysesRun} lần phân tích</div>
            </Link>
          </div>

          <div className="card p-5">
            <div className="flex justify-between items-center mb-3">
              <span className="label">Elo theo kỹ năng</span>
              <Link to="/progress" className="text-xs text-forest-700 hover:underline">Chi tiết →</Link>
            </div>
            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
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
          </div>

          <div className="card p-5">
            <div className="label mb-3">Ván gần đây</div>
            {data.games.length === 0 ? (
              <p className="text-sm text-[#6b7a72]">Chưa có ván nào. <Link className="text-forest-700 underline" to="/play">Chơi ván đầu tiên</Link>.</p>
            ) : (
              <div className="divide-y divide-[#f0ebe1]">
                {data.games.slice(0, 5).map((g) => (
                  <Link key={g.id} to={`/analysis?game=${g.id}`} className="flex justify-between py-2 text-sm hover:bg-[#faf8f3] px-1 rounded">
                    <span>{g.mode === 'ai' ? `vs Stockfish L${g.aiLevel}` : 'Hai người'} · {g.reason}</span>
                    <span className={`font-semibold ${g.outcome === 'win' ? 'text-forest-700' : g.outcome === 'loss' ? 'text-red-700' : ''}`}>{g.result}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <Link to="/puzzles" className="card p-4 block hover:shadow-lg transition">
            <div className="flex justify-between items-center mb-3">
              <span className="label">Daily Puzzle</span>
              {dailyDone ? <span className="chip bg-forest-100 text-forest-700">✓ Đã giải</span> : <span className="chip bg-wood-100 text-wood-700">{daily.rating}</span>}
            </div>
            <div className="pointer-events-none">
              <Board id="daily-preview" fen={daily.fen} orientation={daily.fen.split(' ')[1] === 'w' ? 'white' : 'black'} />
            </div>
            <div className="mt-3 font-semibold">{daily.title}</div>
            <div className="text-xs text-[#6b7a72]">{daily.themes.map((t) => THEME_META[t]?.name ?? t).join(' · ')}</div>
          </Link>
          <div className="card p-4">
            <div className="flex justify-between items-center mb-3">
              <span className="label">Huy hiệu</span>
              <span className="text-xs text-[#6b7a72]">{earned.length}/{BADGES.length}</span>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {BADGES.map((b) => (
                <div key={b.id} title={`${b.name}: ${b.description}`} className={`aspect-square rounded-xl flex items-center justify-center text-xl ${data.badges[b.id] ? 'bg-wood-100' : 'bg-[#f3f0e9] grayscale opacity-40'}`}>
                  {b.icon}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
