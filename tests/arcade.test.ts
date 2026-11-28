import { describe, expect, it } from 'vitest';
import { FATES, answer, fateOf, makeQuestion, multiplier, newRun, pointsFor, sameCells, shareLine, tier, timeFor } from '../src/engine/arcade';
import { evolveSparse } from '../src/engine/life';
import { patternCells } from '../src/engine/patterns';

const neighbours = (cells: [number, number][], [x, y]: [number, number]) => {
  const s = new Set(cells.map(([a, b]) => `${a},${b}`));
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && s.has(`${x + dx},${y + dy}`)) n++;
  return n;
};

describe('arcade questions', () => {
  const qs = Array.from({ length: 3 }, (_, seed) => Array.from({ length: 40 }, (_, r) => makeQuestion(seed + 1, r))).flat();

  it('are the same for the same seed and round', () => {
    expect(makeQuestion(42, 7)).toEqual(makeQuestion(42, 7));
    expect(makeQuestion(42, 7)).not.toEqual(makeQuestion(43, 7));
  });

  it('ask every kind, and only easy kinds at first', () => {
    const kinds = new Set(qs.map((q) => q.kind));
    expect([...kinds].sort()).toEqual(['cell', 'count', 'fate', 'next']);
    for (let s = 1; s < 20; s++) for (let r = 0; r < 4; r++) expect(['cell', 'next']).toContain(makeQuestion(s, r).kind);
  });

  it('have exactly one right answer, checked by the rule', () => {
    for (const q of qs) {
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length);
      for (const [x, y] of q.board) { expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(q.w); expect(y).toBeLessThan(q.h); }
      const next = evolveSparse(q.board, 1);
      if (q.kind === 'next') {
        expect(q.options).toHaveLength(4);
        const right = q.options.filter((o) => sameCells(o.cells!, next));
        expect(right).toHaveLength(1);
        expect(sameCells(q.options[q.answer].cells!, next)).toBe(true);
      } else if (q.kind === 'count') {
        expect(Number(q.options[q.answer].label)).toBe(next.length);
        expect(new Set(q.options.map((o) => o.label)).size).toBe(4);
      } else if (q.kind === 'cell') {
        const alive = next.some(([x, y]) => x === q.mark![0] && y === q.mark![1]);
        expect(q.answer).toBe(alive ? 0 : 1);
        expect(q.explain).toContain(String(neighbours(q.board, q.mark!)));
      } else {
        expect(q.options.map((o) => o.label)).toEqual([...FATES]);
        expect(fateOf(q.board)!.fate).toBe(FATES[q.answer]);
      }
    }
  });

  it('get harder and faster as the run goes on', () => {
    expect(tier(0)).toBe(0);
    expect(tier(4)).toBe(1);
    expect(tier(100)).toBe(5);
    expect(timeFor('next', 5)).toBeLessThan(timeFor('next', 0));
    const late = Array.from({ length: 10 }, (_, s) => makeQuestion(s + 1, 30));
    expect(Math.max(...late.map((q) => q.w))).toBeGreaterThan(6);
  });
});

describe('fates', () => {
  it('are told by running the rule', () => {
    expect(fateOf([[0, 0], [1, 0]])).toEqual({ fate: 'Dies out', after: 1 });
    expect(fateOf(patternCells('block'))!.fate).toBe('Settles still');
    expect(fateOf(patternCells('blinker'))!.fate).toBe('Keeps blinking');
    expect(fateOf(patternCells('glider'))!.fate).toBe('Flies away');
    // The R-pentomino runs for 1103 generations and ends in a mixture: no single answer.
    expect(fateOf(patternCells('rpentomino'))).toBeNull();
  });
});

describe('arcade scoring', () => {
  it('multiplies a streak, adds a bonus for speed and ends after three misses', () => {
    expect([0, 2, 3, 5, 6, 30].map(multiplier)).toEqual([1, 1, 2, 2, 3, 5]);
    expect(pointsFor(0, 10, 10)).toBe(150);
    expect(pointsFor(2, 0, 10)).toBe(200);
    let s = newRun();
    for (let i = 0; i < 4; i++) s = answer(s, true, 5, 10).state;
    expect(s.streak).toBe(4);
    expect(s.score).toBe(125 + 125 + 225 + 225);
    s = answer(s, false, 0, 10).state;
    expect(s.streak).toBe(0);
    expect(s.best).toBe(4);
    s = answer(answer(s, false, 0, 10).state, false, 0, 10).state;
    expect(s.over).toBe(true);
    expect(answer(s, true, 10, 10).points).toBe(0);
    expect(shareLine(s, [true, true, false])).toContain('⚫⚫⚪');
  });
});
