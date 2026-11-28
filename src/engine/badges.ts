/**
 * Badges: milestones in Play, worked out from what the game already keeps
 * (the best score on each level, and the arcade's records), so there is no
 * separate list to fall out of step with the scores.
 */
import { CHAPTERS, type LevelScore } from './game';

export interface ArcadeRecord { best: number; bestStreak: number; games: number; answered: number }
export interface Progress { scores: Record<string, LevelScore>; arcade: ArcadeRecord }

export interface Badge {
  id: string;
  name: string;
  /** How to earn it, in a few words. */
  how: string;
  /** Slate or shell: the stone the badge is drawn on. */
  tone: 'slate' | 'shell' | 'gold';
  /** A short glyph drawn on the stone. */
  glyph: string;
  earned(p: Progress): boolean;
}

const levelScores = (p: Progress) => Object.values(p.scores);
const chapterScores = (p: Progress, i: number) => CHAPTERS[i].levels.map((_, j) => p.scores[`${CHAPTERS[i].id}:${j}`]);
const chapterDone = (p: Progress, i: number) => chapterScores(p, i).every(Boolean);
export const totalStars = (p: Progress) => levelScores(p).reduce((s, x) => s + (x?.stars ?? 0), 0);
export const maxStars = () => CHAPTERS.reduce((s, c) => s + c.levels.length * 3, 0);

const chapterBadges: Badge[] = CHAPTERS.map((c, i) => ({
  id: `chapter:${c.id}`,
  name: c.title,
  how: `Finish chapter ${i + 1}`,
  tone: 'slate' as const,
  glyph: String(i + 1),
  earned: (p: Progress) => chapterDone(p, i),
}));

export const BADGES: Badge[] = [
  { id: 'first', name: 'First stone', how: 'Win any level', tone: 'shell', glyph: '●', earned: (p) => levelScores(p).length > 0 },
  { id: 'clean', name: 'Clean solve', how: 'Win a level with three stars', tone: 'shell', glyph: '★', earned: (p) => levelScores(p).some((s) => s.stars === 3) },
  { id: 'unaided', name: 'Unaided', how: 'Finish a chapter without a hint', tone: 'shell', glyph: '✦', earned: (p) => CHAPTERS.some((_, i) => chapterDone(p, i) && chapterScores(p, i).every((s) => !s!.hint)) },
  ...chapterBadges,
  { id: 'stars:25', name: 'Constellation', how: 'Collect 25 stars', tone: 'shell', glyph: '25', earned: (p) => totalStars(p) >= 25 },
  { id: 'stars:50', name: 'Galaxy', how: 'Collect 50 stars', tone: 'shell', glyph: '50', earned: (p) => totalStars(p) >= 50 },
  { id: 'stars:all', name: 'Every star', how: 'Collect every star', tone: 'gold', glyph: '★', earned: (p) => totalStars(p) >= maxStars() },
  { id: 'campaign', name: 'Life, understood', how: 'Finish every chapter', tone: 'gold', glyph: '∞', earned: (p) => CHAPTERS.every((_, i) => chapterDone(p, i)) },
  { id: 'arcade:1k', name: 'Quick eye', how: 'Score 1,000 in the arcade', tone: 'shell', glyph: '1k', earned: (p) => p.arcade.best >= 1000 },
  { id: 'arcade:5k', name: 'Sharp eye', how: 'Score 5,000 in the arcade', tone: 'slate', glyph: '5k', earned: (p) => p.arcade.best >= 5000 },
  { id: 'arcade:10k', name: 'Oracle', how: 'Score 10,000 in the arcade', tone: 'gold', glyph: '10k', earned: (p) => p.arcade.best >= 10000 },
  { id: 'streak:10', name: 'On a roll', how: '10 right in a row', tone: 'shell', glyph: '×10', earned: (p) => p.arcade.bestStreak >= 10 },
  { id: 'streak:25', name: 'Unbroken', how: '25 right in a row', tone: 'slate', glyph: '×25', earned: (p) => p.arcade.bestStreak >= 25 },
  { id: 'answers:100', name: 'Hundred questions', how: 'Answer 100 arcade questions', tone: 'shell', glyph: '100', earned: (p) => p.arcade.answered >= 100 },
];

export const earnedIds = (p: Progress): Set<string> => new Set(BADGES.filter((b) => b.earned(p)).map((b) => b.id));

/** Badges in `after` that were not in `before`, in list order. */
export function newlyEarned(before: Set<string>, after: Set<string>): Badge[] {
  return BADGES.filter((b) => after.has(b.id) && !before.has(b.id));
}

export const emptyArcade = (): ArcadeRecord => ({ best: 0, bestStreak: 0, games: 0, answered: 0 });
