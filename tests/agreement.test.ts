import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/engine/census';
import { Fireflies } from '../src/engine/models/fireflies';
import { biasedNoise, share, voteStep } from '../src/engine/models/toom';
import { Voters } from '../src/engine/models/voter';
import { WHY } from '../src/ui/appsWhy';

describe('Fireflies', () => {
  const run = (e: number) => { const f = new Fireflies(40, e, 0.02, mulberry32(1)); for (let k = 0; k < 1500; k++) f.step(); return f.order(); };
  it('fall into step when they see each other, and stay scattered when they do not', () => {
    expect(run(0.05)).toBeGreaterThan(0.99);
    expect(run(0)).toBeLessThan(0.1);
  });
  it('once all flash together, every later flash is a single burst', () => {
    const f = new Fireflies(20, 0.05, 0.02, mulberry32(2));
    for (let k = 0; k < 1500; k++) f.step();
    const counts: number[] = [];
    for (let k = 0; k < 200; k++) { const c = f.step(); if (c) counts.push(c); }
    expect(counts.every((c) => c === 400)).toBe(true);
  });
});

describe("Toom's rule", () => {
  const hold = (rule: 'toom' | 'symmetric') => {
    let g: Uint8Array = new Uint8Array(80 * 80).fill(1);
    const rng = mulberry32(2);
    for (let k = 0; k < 1600; k++) { biasedNoise(g, 0.04, rng); g = voteStep(g, 80, rule); }
    return share(g);
  };
  it('keeps its bit under biased noise, where the symmetric vote loses it', () => {
    expect(hold('toom')).toBeGreaterThan(0.95);
    expect(hold('symmetric')).toBeLessThan(0.2);
  });
  it('erodes any island of errors, while the symmetric vote keeps a 2 × 2 square forever', () => {
    const n = 20;
    const island = () => { const g = new Uint8Array(n * n).fill(1); for (let y = 5; y < 12; y++) for (let x = 5; x < 12; x++) g[y * n + x] = 0; g[3 * n + 3] = 0; return g; };
    let t: Uint8Array = island();
    for (let k = 0; k < 30; k++) t = voteStep(t, n, 'toom');
    expect(share(t)).toBe(1);
    let s: Uint8Array = new Uint8Array(n * n).fill(1);
    for (const i of [5 * n + 5, 5 * n + 6, 6 * n + 5, 6 * n + 6]) s[i] = 0;
    for (let k = 0; k < 30; k++) s = voteStep(s, n, 'symmetric');
    expect(share(s)).toBe(1 - 4 / (n * n));
  });
});

describe('Voter model', () => {
  it('a few zealots win everyone over', () => {
    const v = new Voters(40, 0.01, mulberry32(3));
    for (let k = 0; k < 1500; k++) v.sweep();
    expect(v.share()).toBe(1);
  });
  it('without zealots it still ends in agreement, on one side or the other', () => {
    const v = new Voters(16, 0, mulberry32(5));
    for (let k = 0; k < 4000 && v.share() % 1 !== 0; k++) v.sweep();
    expect([0, 1]).toContain(v.share());
  });
});

describe('Application reasoning', () => {
  it('every new application explains its rule, its reasoning and an experiment', () => {
    for (const t of ['Fireflies that flash together', "Reliable memory from unreliable parts (Toom's rule)", 'Opinions, imitation and the stubborn few (voter model)']) {
      const w = WHY[t];
      expect(w, t).toBeDefined();
      for (const part of [w.rule, w.why, w.tryIt]) expect(part.length).toBeGreaterThan(60);
    }
  });
});
