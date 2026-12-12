/**
 * Lưu trữ tiến độ:
 *  - Luôn lưu localStorage (hoạt động offline, không cần tài khoản).
 *  - Khi đăng nhập Supabase: đồng bộ bảng `user_progress` (jsonb) và ghi từng ván vào bảng `games`.
 */
import { supabase } from '../lib/supabase';
import { normalizeUserData, type GameRecord, type UserData } from './types';

const LOCAL_KEY = (uid: string | null) => `chess-academy:data:${uid ?? 'guest'}`;

export function loadLocal(uid: string | null): UserData {
  try {
    const raw = localStorage.getItem(LOCAL_KEY(uid));
    return normalizeUserData(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeUserData(null);
  }
}

export function saveLocal(uid: string | null, data: UserData) {
  try {
    localStorage.setItem(LOCAL_KEY(uid), JSON.stringify(data));
  } catch {
    /* bộ nhớ đầy hoặc bị chặn – bỏ qua */
  }
}

export async function loadCloud(uid: string): Promise<UserData | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('user_progress').select('data, updated_at').eq('user_id', uid).maybeSingle();
  if (error) throw error;
  return data ? normalizeUserData(data.data as UserData) : null;
}

export async function saveCloud(uid: string, data: UserData) {
  if (!supabase) return;
  const { error } = await supabase
    .from('user_progress')
    .upsert({ user_id: uid, data, updated_at: new Date(data.updatedAt).toISOString() }, { onConflict: 'user_id' });
  if (error) throw error;
}

export async function insertCloudGame(uid: string, g: GameRecord) {
  if (!supabase) return;
  const { error } = await supabase.from('games').upsert({
    id: g.id,
    user_id: uid,
    played_at: new Date(g.date).toISOString(),
    mode: g.mode,
    ai_level: g.aiLevel ?? null,
    player_color: g.playerColor,
    result: g.result,
    outcome: g.outcome ?? null,
    reason: g.reason,
    pgn: g.pgn,
    accuracy_white: g.accuracy?.w ?? null,
    accuracy_black: g.accuracy?.b ?? null,
  });
  if (error) throw error;
}

/** Chọn bản mới hơn giữa cục bộ và đám mây. */
export function pickNewer(a: UserData, b: UserData | null): UserData {
  if (!b) return a;
  return b.updatedAt >= a.updatedAt ? b : a;
}
