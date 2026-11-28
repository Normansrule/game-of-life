/**
 * What Play keeps between visits: the arcade's records (the campaign's scores
 * live with the game view), and the badges already announced, so each badge
 * is celebrated once.
 */
import { type ArcadeRecord, type Badge, type Progress, earnedIds, emptyArcade, newlyEarned } from '../engine/badges';
import type { LevelScore } from '../engine/game';

const ARCADE = 'life-tree:arcade:v1';
const SEEN = 'life-tree:badges:v1';
const GAME = 'life-tree:game:v1';

const read = <T>(k: string, fallback: T): T => {
  try { const v = JSON.parse(localStorage.getItem(k) ?? 'null'); return v ?? fallback; } catch { return fallback; }
};
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked: lasts this visit */ } };

let memArcade: ArcadeRecord | null = null;
export function loadArcade(): ArcadeRecord {
  if (!memArcade) memArcade = { ...emptyArcade(), ...read<Partial<ArcadeRecord>>(ARCADE, {}) };
  return memArcade;
}
export function saveArcade(r: ArcadeRecord) { memArcade = r; write(ARCADE, r); }

export function progress(): Progress {
  const g = read<{ scores?: Record<string, LevelScore> }>(GAME, {});
  return { scores: g.scores ?? {}, arcade: loadArcade() };
}

/** Badges earned since they were last checked; marks them as announced. */
export function freshBadges(p: Progress = progress()): Badge[] {
  const now = earnedIds(p);
  const seen = new Set(read<string[]>(SEEN, []));
  const fresh = newlyEarned(seen, now);
  if (fresh.length) write(SEEN, [...new Set([...seen, ...now])]);
  return fresh;
}

/** On the first visit with badges, count what was already earned as announced, so returning players aren't flooded. */
export function primeBadges() {
  try { if (localStorage.getItem(SEEN) !== null) return; } catch { return; }
  write(SEEN, [...earnedIds(progress())]);
}
