import { beginnerChapters } from './beginner';
import { intermediateChapters } from './intermediate';
import { advancedChapters } from './advanced';
import type { Chapter, Lesson, LevelId } from './types';

export * from './types';

export const ALL_CHAPTERS: Chapter[] = [...beginnerChapters, ...intermediateChapters, ...advancedChapters];

export const ALL_LESSONS: Lesson[] = ALL_CHAPTERS.flatMap((c) => c.lessons);

export function chaptersByLevel(level: LevelId): Chapter[] {
  return ALL_CHAPTERS.filter((c) => c.level === level);
}

export function findLesson(id: string): { lesson: Lesson; chapter: Chapter; index: number } | null {
  for (const chapter of ALL_CHAPTERS) {
    const index = chapter.lessons.findIndex((l) => l.id === id);
    if (index >= 0) return { lesson: chapter.lessons[index], chapter, index };
  }
  return null;
}

/** Bài kế tiếp trong toàn bộ lộ trình. */
export function nextLesson(id: string): Lesson | null {
  const i = ALL_LESSONS.findIndex((l) => l.id === id);
  return i >= 0 && i + 1 < ALL_LESSONS.length ? ALL_LESSONS[i + 1] : null;
}
