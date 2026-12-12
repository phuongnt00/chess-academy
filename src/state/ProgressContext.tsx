import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { BADGES, type Badge } from '../data/badges';
import { updateElo, todayKey } from '../lib/rating';
import type { SkillKey } from '../data/lessons/types';
import { insertCloudGame, loadCloud, loadLocal, pickNewer, saveCloud, saveLocal } from './storage';
import { defaultUserData, type GameRecord, type Settings, type UserData } from './types';

type SyncState = 'local' | 'syncing' | 'synced' | 'error';

interface Ctx {
  data: UserData;
  user: User | null;
  sync: SyncState;
  syncError: string | null;
  update: (fn: (d: UserData) => UserData) => void;
  setSettings: (s: Partial<Settings>) => void;
  saveLessonStep: (lessonId: string, step: number) => void;
  completeLesson: (lessonId: string, score: number, skill: SkillKey, passed: boolean) => void;
  recordPuzzle: (p: { id: string; rating: number; themes: string[]; solved: boolean; daily: boolean }) => { before: number; after: number };
  recordGame: (g: GameRecord, opponentElo?: number) => void;
  updateGame: (id: string, patch: Partial<GameRecord>) => void;
  recordOpening: (id: string, perfect: boolean) => void;
  recordAnalysis: () => void;
  addStudySeconds: (sec: number) => void;
  newBadges: Badge[];
  dismissBadges: () => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  resetProgress: () => void;
}

const ProgressContext = createContext<Ctx | null>(null);

const THEME_SKILL: Record<string, SkillKey> = {
  mateIn1: 'tactics', mateIn2: 'calculation', mateIn3: 'calculation', mateIn4: 'calculation',
  fork: 'tactics', pin: 'tactics', skewer: 'tactics', discoveredAttack: 'tactics', decoy: 'tactics', removeDefender: 'tactics',
  endgame: 'endgames', opposition: 'endgames', pawnBreakthrough: 'calculation', lucena: 'endgames', philidor: 'endgames',
};

function withBadges(d: UserData): { data: UserData; earned: Badge[] } {
  const earned: Badge[] = [];
  const badges = { ...d.badges };
  for (const b of BADGES) {
    if (!badges[b.id] && b.check(d)) {
      badges[b.id] = Date.now();
      earned.push(b);
    }
  }
  return { data: earned.length ? { ...d, badges } : d, earned };
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<UserData>(() => loadLocal(null));
  const [sync, setSync] = useState<SyncState>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [newBadges, setNewBadges] = useState<Badge[]>([]);
  const uidRef = useRef<string | null>(null);
  const saveTimer = useRef<number | null>(null);
  const loadedRef = useRef(false);

  // Theo dõi phiên đăng nhập Supabase
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: s }) => setUser(s.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Tải dữ liệu khi người dùng thay đổi
  useEffect(() => {
    const uid = user?.id ?? null;
    uidRef.current = uid;
    loadedRef.current = false;
    const local = loadLocal(uid);
    setData(local);
    if (!uid) {
      setSync('local');
      loadedRef.current = true;
      return;
    }
    setSync('syncing');
    loadCloud(uid)
      .then((cloud) => {
        if (uidRef.current !== uid) return;
        let merged = pickNewer(local, cloud);
        // Lần đầu đăng nhập: mang theo tiến độ khách nếu tài khoản còn trống
        if (!cloud) {
          const guest = loadLocal(null);
          if (guest.updatedAt > merged.updatedAt || Object.keys(merged.lessons).length === 0) merged = { ...guest, updatedAt: Date.now() };
        }
        setData(merged);
        saveLocal(uid, merged);
        return saveCloud(uid, merged);
      })
      .then(() => {
        setSync('synced');
        setSyncError(null);
      })
      .catch((e) => {
        setSync('error');
        setSyncError(e?.message ?? String(e));
      })
      .finally(() => {
        loadedRef.current = true;
      });
  }, [user?.id]);

  const persist = useCallback((d: UserData) => {
    const uid = uidRef.current;
    saveLocal(uid, d);
    if (!uid || !supabase) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      setSync('syncing');
      saveCloud(uid, d)
        .then(() => {
          setSync('synced');
          setSyncError(null);
        })
        .catch((e) => {
          setSync('error');
          setSyncError(e?.message ?? String(e));
        });
    }, 1200);
  }, []);

  const update = useCallback(
    (fn: (d: UserData) => UserData) => {
      setData((prev) => {
        const next0 = { ...fn(prev), updatedAt: Date.now() };
        const { data: next, earned } = withBadges(next0);
        if (earned.length) setNewBadges((b) => [...b, ...earned]);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const setSettings = useCallback((s: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...s } })), [update]);

  const saveLessonStep = useCallback(
    (lessonId: string, step: number) =>
      update((d) => {
        const cur = d.lessons[lessonId] ?? { step: 0, completed: false, attempts: 0, updatedAt: 0 };
        return { ...d, lastLessonId: lessonId, lessons: { ...d.lessons, [lessonId]: { ...cur, step, updatedAt: Date.now() } } };
      }),
    [update],
  );

  const completeLesson = useCallback(
    (lessonId: string, score: number, skill: SkillKey, passed: boolean) =>
      update((d) => {
        const cur = d.lessons[lessonId] ?? { step: 0, completed: false, attempts: 0, updatedAt: 0 };
        const first = !cur.completed && passed;
        // Elo kỹ năng: hoàn thành bài lần đầu được cộng theo điểm số (bài học là "đối thủ" 1000–1600)
        const skillNow = d.skills[skill];
        const target = 900 + (score / 100) * 700;
        const nextSkill = first ? Math.round(skillNow + Math.max(-10, (target - skillNow) * 0.15 + (score >= 70 ? 8 : 0))) : skillNow;
        return {
          ...d,
          lastLessonId: lessonId,
          skills: { ...d.skills, [skill]: nextSkill },
          lessons: {
            ...d.lessons,
            [lessonId]: {
              step: 0,
              completed: cur.completed || passed,
              score,
              bestScore: Math.max(cur.bestScore ?? 0, score),
              attempts: cur.attempts + 1,
              updatedAt: Date.now(),
            },
          },
        };
      }),
    [update],
  );

  const recordPuzzle = useCallback(
    (p: { id: string; rating: number; themes: string[]; solved: boolean; daily: boolean }) => {
      const result = { before: 0, after: 0 };
      update((d) => {
        const attempts = d.puzzleAttempts.length;
        const before = d.puzzleRating;
        const after = updateElo(before, p.rating, p.solved ? 1 : 0, attempts);
        result.before = before;
        result.after = after;
        const skills = { ...d.skills };
        const touched = new Set(p.themes.map((t) => THEME_SKILL[t]).filter(Boolean));
        touched.forEach((s) => (skills[s] = updateElo(skills[s], p.rating, p.solved ? 1 : 0, attempts)));
        const today = todayKey();
        return {
          ...d,
          puzzleRating: after,
          skills,
          puzzleAttempts: [...d.puzzleAttempts, { id: p.id, date: Date.now(), solved: p.solved, ratingBefore: before, ratingAfter: after, themes: p.themes }].slice(-1000),
          ratingHistory: [...d.ratingHistory, { date: Date.now(), kind: 'puzzle' as const, rating: after }].slice(-1000),
          dailySolved: p.daily && p.solved ? { ...d.dailySolved, [today]: true } : d.dailySolved,
        };
      });
      return result;
    },
    [update],
  );

  const recordGame = useCallback(
    (g: GameRecord, opponentElo?: number) => {
      let rec = g;
      update((d) => {
        let playRating = d.playRating;
        let ratingHistory = d.ratingHistory;
        if (g.mode === 'ai' && opponentElo && g.outcome) {
          const score = g.outcome === 'win' ? 1 : g.outcome === 'draw' ? 0.5 : 0;
          playRating = updateElo(playRating, opponentElo, score, d.games.filter((x) => x.mode === 'ai').length);
          ratingHistory = [...ratingHistory, { date: Date.now(), kind: 'play' as const, rating: playRating }];
          rec = { ...g, ratingAfter: playRating };
        }
        return { ...d, playRating, ratingHistory, games: [rec, ...d.games.filter((x) => x.id !== g.id)].slice(0, 300) };
      });
      const uid = uidRef.current;
      if (uid) insertCloudGame(uid, rec).catch((e) => setSyncError(e?.message ?? String(e)));
    },
    [update],
  );

  const updateGame = useCallback(
    (id: string, patch: Partial<GameRecord>) => {
      update((d) => ({ ...d, games: d.games.map((g) => (g.id === id ? { ...g, ...patch } : g)) }));
      const uid = uidRef.current;
      if (uid && patch.accuracy) {
        const g = data.games.find((x) => x.id === id);
        if (g) insertCloudGame(uid, { ...g, ...patch }).catch(() => undefined);
      }
    },
    [update, data.games],
  );

  const recordOpening = useCallback(
    (id: string, perfect: boolean) =>
      update((d) => {
        const cur = d.openings[id] ?? { practiced: 0, perfect: 0, lastAt: 0 };
        const skills = { ...d.skills };
        if (perfect) skills.openings = Math.round(skills.openings + 6);
        return { ...d, skills, openings: { ...d.openings, [id]: { practiced: cur.practiced + 1, perfect: cur.perfect + (perfect ? 1 : 0), lastAt: Date.now() } } };
      }),
    [update],
  );

  const recordAnalysis = useCallback(() => update((d) => ({ ...d, analysesRun: d.analysesRun + 1 })), [update]);

  const addStudySeconds = useCallback(
    (sec: number) =>
      update((d) => {
        const k = todayKey();
        return { ...d, studySeconds: { ...d.studySeconds, [k]: (d.studySeconds[k] ?? 0) + sec } };
      }),
    [update],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase chưa được cấu hình.';
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase chưa được cấu hình.';
    const { error } = await supabase.auth.signUp({ email, password });
    return error ? error.message : null;
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
  }, []);

  const resetProgress = useCallback(() => {
    update((d) => defaultsFrom(d));
  }, [update]);

  const value = useMemo<Ctx>(
    () => ({
      data, user, sync, syncError, update, setSettings, saveLessonStep, completeLesson, recordPuzzle, recordGame, updateGame,
      recordOpening, recordAnalysis, addStudySeconds, newBadges, dismissBadges: () => setNewBadges([]), signIn, signUp, signOut, resetProgress,
    }),
    [data, user, sync, syncError, update, setSettings, saveLessonStep, completeLesson, recordPuzzle, recordGame, updateGame, recordOpening, recordAnalysis, addStudySeconds, newBadges, signIn, signUp, signOut, resetProgress],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

function defaultsFrom(d: UserData): UserData {
  const base = defaultUserData();
  return { ...base, displayName: d.displayName, settings: d.settings };
}

export function useProgress(): Ctx {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress phải nằm trong ProgressProvider');
  return ctx;
}
