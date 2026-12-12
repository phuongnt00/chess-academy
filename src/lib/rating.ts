/** Hệ số kỳ vọng Elo chuẩn. */
export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + Math.pow(10, (opponent - rating) / 400));
}

/** Cập nhật Elo. score: 1 thắng, 0.5 hòa, 0 thua. K giảm dần theo số ván đã chơi. */
export function updateElo(rating: number, opponent: number, score: number, games: number): number {
  const k = games < 10 ? 40 : games < 30 ? 28 : 20;
  return Math.round(rating + k * (score - expectedScore(rating, opponent)));
}

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Chuỗi ngày học liên tục tính đến hôm nay (hoặc hôm qua nếu hôm nay chưa học). */
export function computeStreak(activeDays: string[]): number {
  const set = new Set(activeDays);
  const d = new Date();
  if (!set.has(todayKey(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (set.has(todayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function longestStreak(activeDays: string[]): number {
  const sorted = [...new Set(activeDays)].sort();
  let best = 0;
  let cur = 0;
  let prev: Date | null = null;
  for (const k of sorted) {
    const d = new Date(k + 'T00:00:00');
    if (prev && Math.round((d.getTime() - prev.getTime()) / 86400000) === 1) cur++;
    else cur = 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}
