import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/engine/census';
import { ISING_TC, Ising } from '../src/engine/models/ising';
import { Cooperation, wellMixedCooperators } from '../src/engine/models/cooperation';
import { Aggregate, fractalDimension } from '../src/engine/models/dla';
import { WHY } from '../src/ui/appsWhy';

const run = (m: { sweep(): number }, k: number) => { for (let i = 0; i < k; i++) m.sweep(); };

describe('Ising magnet', () => {
  it('has the exact critical temperature and the right ground-state energy', () => {
    expect(ISING_TC).toBeCloseTo(2.269185, 5);
    expect(new Ising(10, 1, mulberry32(1), 'up').energy()).toBe(-2);
  });

  it('stays magnetised when cold and loses it when hot', () => {
    const cold = new Ising(40, 1.5, mulberry32(1), 'up');
    const hot = new Ising(40, 3.5, mulberry32(1), 'up');
    run(cold, 200); run(hot, 200);
    expect(Math.abs(cold.magnetisation())).toBeGreaterThan(0.95);
    expect(Math.abs(hot.magnetisation())).toBeLessThan(0.2);
    expect(hot.energy()).toBeGreaterThan(cold.energy());
  });
});

describe('Spatial prisoner\'s dilemma', () => {
  const after = (b: number) => { const c = new Cooperation(80, b, 0.9, mulberry32(3)); for (let k = 0; k < 100; k++) c.step(); return c.cooperators(); };

  it('cooperators hold out on a grid for small temptations and lose for large ones', () => {
    expect(after(1.3)).toBeGreaterThan(0.6);
    const chaos = after(1.9);
    expect(chaos).toBeGreaterThan(0.2);
    expect(chaos).toBeLessThan(0.5);
    expect(after(2.5)).toBeLessThan(0.05);
  });

  it('in a well-mixed crowd defectors win for any temptation above 1', () => {
    expect(wellMixedCooperators(0.9, 1.1)).toBe(0);
    expect(wellMixedCooperators(1, 3)).toBe(1);
  });

  it('a square only ever copies a strategy from its own neighbourhood', () => {
    const c = new Cooperation(20, 1.9, 0.5, mulberry32(9));
    const before = c.strategy.slice();
    c.step();
    for (let i = 0; i < before.length; i++) {
      const x = i % 20, y = (i / 20) | 0;
      let seen = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (before[((y + dy + 20) % 20) * 20 + ((x + dx + 20) % 20)] === c.strategy[i]) seen = true;
      expect(seen).toBe(true);
    }
  });
});

describe('Diffusion-limited aggregation', () => {
  const grow = (stick: number) => {
    const a = new Aggregate(161, 161, stick, mulberry32(4));
    const s: Array<[number, number]> = [];
    while (a.add()) if (a.size % 100 === 0) s.push([a.gyration(), a.size]);
    return { a, d: fractalDimension(s) };
  };

  it('grows one connected cluster', () => {
    const { a } = grow(1);
    const seen = new Uint8Array(a.grid.length);
    const stack = [80 * 161 + 80];
    seen[stack[0]] = 1;
    let n = 0;
    while (stack.length) {
      const i = stack.pop()!; n++;
      for (const j of [i - 1, i + 1, i - 161, i + 161]) if (a.grid[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
    }
    expect(n).toBe(a.size);
  });

  it('is a fractal between a line and a disc, and less sticky particles pack it denser', () => {
    const sticky = grow(1), slippery = grow(0.2);
    expect(sticky.d).toBeGreaterThan(1.5);
    expect(sticky.d).toBeLessThan(1.95);
    expect(slippery.a.size).toBeGreaterThan(sticky.a.size);
  });

  it('fractalDimension reads 1 for a line and 2 for a disc', () => {
    expect(fractalDimension([[1, 1], [10, 10], [100, 100]])).toBeCloseTo(1);
    expect(fractalDimension([[1, 3], [10, 300], [100, 30000]])).toBeCloseTo(2);
  });
});

describe('Application reasoning', () => {
  it('every new application explains its rule, its reasoning and an experiment', () => {
    for (const t of ['Magnets and phase transitions (Ising)', 'Why cooperation survives (spatial prisoner\'s dilemma)', 'Lightning, frost and dendrites (DLA)']) {
      const w = WHY[t];
      expect(w, t).toBeDefined();
      for (const part of [w.rule, w.why, w.tryIt]) expect(part.length).toBeGreaterThan(60);
    }
  });
});
