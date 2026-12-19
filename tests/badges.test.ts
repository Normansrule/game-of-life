import { describe, expect, it } from 'vitest';
import { BADGES, earnedIds, emptyArcade, maxStars, newlyEarned, totalStars } from '../src/engine/badges';
import { CHAPTERS } from '../src/engine/game';

const all = (stars: number, hint = false) => Object.fromEntries(CHAPTERS.flatMap((c) => c.levels.map((_, i) => [`${c.id}:${i}`, { stars, tries: 1, hint }])));

describe('badges', () => {
  it('start empty and have unique ids', () => {
    expect(earnedIds({ scores: {}, arcade: emptyArcade() }).size).toBe(0);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(BADGES.filter((b) => b.id.startsWith('chapter:'))).toHaveLength(CHAPTERS.length);
  });

  it('follow the scores', () => {
    const one = { scores: { [`${CHAPTERS[0].id}:0`]: { stars: 2, tries: 3, hint: false } }, arcade: emptyArcade() };
    expect([...earnedIds(one)]).toEqual(['first']);
    const done = { scores: all(3), arcade: emptyArcade() };
    expect(totalStars(done)).toBe(maxStars());
    const ids = earnedIds(done);
    for (const id of ['clean', 'unaided', 'stars:all', 'campaign', `chapter:${CHAPTERS[8].id}`]) expect(ids.has(id)).toBe(true);
    expect(earnedIds({ scores: all(1, true), arcade: emptyArcade() }).has('unaided')).toBe(false);
  });

  it('follow the arcade records, and report only the new ones', () => {
    const before = earnedIds({ scores: {}, arcade: emptyArcade() });
    const after = earnedIds({ scores: {}, arcade: { best: 5200, bestStreak: 11, games: 2, answered: 40 } });
    expect(newlyEarned(before, after).map((b) => b.id)).toEqual(['arcade:1k', 'arcade:5k', 'streak:10']);
  });
});
