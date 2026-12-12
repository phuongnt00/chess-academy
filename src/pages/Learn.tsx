import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ALL_LESSONS, chaptersByLevel, findLesson, LEVEL_META, SKILL_META, type LevelId } from '../data/lessons';
import { useProgress } from '../state/ProgressContext';
import { PageHeader, ProgressBar, Segmented } from '../components/ui';

export default function Learn() {
  const { data } = useProgress();
  const firstIncomplete = ALL_LESSONS.find((l) => !data.lessons[l.id]?.completed);
  const resume = data.lastLessonId && !data.lessons[data.lastLessonId]?.completed ? findLesson(data.lastLessonId) : null;
  const target = resume?.lesson ?? firstIncomplete;
  const [level, setLevel] = useState<LevelId>(() => (target ? findLesson(target.id)!.chapter.level : 'beginner'));

  const levelStats = (lv: LevelId) => {
    const ls = chaptersByLevel(lv).flatMap((c) => c.lessons);
    const done = ls.filter((l) => data.lessons[l.id]?.completed).length;
    return { done, total: ls.length };
  };

  return (
    <div>
      <PageHeader title="Lộ trình học" subtitle="Ba cấp độ, mỗi chương kết thúc bằng một bài kiểm tra. Tiến độ được lưu tự động – bạn có thể tiếp tục ở bất kỳ lúc nào." />

      {target && (
        <Link to={`/learn/${target.id}`} className="card p-5 mb-6 flex flex-wrap items-center gap-4 hover:shadow-lg transition bg-gradient-to-r from-forest-800 to-forest-700 text-white border-0">
          <div className="text-4xl">♞</div>
          <div className="flex-1 min-w-[200px]">
            <div className="text-xs uppercase tracking-wider text-forest-100/80 font-semibold">{resume ? 'Tiếp tục bài đang học' : 'Bài học tiếp theo'}</div>
            <div className="text-xl font-serif font-bold">{target.title}</div>
            <div className="text-sm text-forest-100/80">{target.summary}</div>
            {resume && <div className="text-xs mt-1 text-wood-200">Đang ở bước {(data.lessons[target.id]?.step ?? 0) + 1}/{target.steps.length}</div>}
          </div>
          <span className="btn bg-wood-300 text-forest-900 hover:bg-wood-200">{resume ? 'Tiếp tục' : 'Bắt đầu'} →</span>
        </Link>
      )}

      <div className="grid sm:grid-cols-3 gap-3 mb-6">
        {(Object.keys(LEVEL_META) as LevelId[]).map((lv) => {
          const st = levelStats(lv);
          const meta = LEVEL_META[lv];
          return (
            <button key={lv} onClick={() => setLevel(lv)} className={`card p-4 text-left transition ${level === lv ? 'ring-2 ring-forest-500' : 'hover:shadow-lg'}`}>
              <div className="flex items-center justify-between">
                <span className="font-serif text-lg font-bold" style={{ color: meta.color }}>{meta.name}</span>
                <span className="text-xs text-[#6b7a72]">{st.done}/{st.total}</span>
              </div>
              <div className="text-xs text-[#5f6f66] mt-1 mb-3">{meta.description}</div>
              <ProgressBar value={(st.done / st.total) * 100} color={meta.color} />
            </button>
          );
        })}
      </div>

      <div className="mb-4">
        <Segmented value={level} onChange={setLevel} options={(Object.keys(LEVEL_META) as LevelId[]).map((l) => ({ value: l, label: `${LEVEL_META[l].name} · ${LEVEL_META[l].vi}` }))} />
      </div>

      <div className="space-y-5">
        {chaptersByLevel(level).map((ch, ci) => {
          const done = ch.lessons.filter((l) => data.lessons[l.id]?.completed).length;
          return (
            <section key={ch.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                <div>
                  <div className="label">Chương {ci + 1}</div>
                  <h2 className="font-serif text-xl font-bold text-forest-900">{ch.title}</h2>
                  <p className="text-sm text-[#5f6f66]">{ch.description}</p>
                </div>
                <div className="w-40">
                  <div className="text-xs text-right text-[#6b7a72] mb-1">{done}/{ch.lessons.length} bài</div>
                  <ProgressBar value={(done / ch.lessons.length) * 100} />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {ch.lessons.map((l) => {
                  const p = data.lessons[l.id];
                  const status = p?.completed ? 'done' : p ? 'progress' : 'new';
                  return (
                    <Link
                      key={l.id}
                      to={`/learn/${l.id}`}
                      className={`rounded-xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md ${l.exam ? 'border-wood-300 bg-wood-50/60' : 'border-[#ece6da] bg-[#fdfcf9]'}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-[#6b7a72]">
                          {l.exam ? '📝 Kiểm tra' : `${SKILL_META[l.skill].icon} ${SKILL_META[l.skill].name}`} · {l.minutes} phút
                        </span>
                        {status === 'done' && <span className="chip bg-forest-100 text-forest-700">✓ {p?.bestScore ?? 100}%</span>}
                        {status === 'progress' && <span className="chip bg-wood-100 text-wood-700">Đang học</span>}
                      </div>
                      <div className="font-semibold text-forest-900">{l.title}</div>
                      <div className="text-xs text-[#6b7a72] mt-1">{l.summary}</div>
                      <div className="text-[11px] text-[#9aa59f] mt-2">{l.steps.length} bước · {l.steps.filter((s) => s.type === 'task' || s.type === 'quiz').length} bài tập</div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
