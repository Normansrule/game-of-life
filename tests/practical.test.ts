import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/engine/census';
import { burn, crossingChance, randomForest, PERCOLATION_THRESHOLD } from '../src/engine/models/percolation';
import { makeMaze, tracePath, waveDistances } from '../src/engine/models/wavefront';
import { Evacuation } from '../src/engine/models/evacuation';

describe('Percolation', () => {
  it('a full forest burns straight across, an empty one not at all', () => {
    expect(burn(new Uint8Array(30 * 20).fill(1), 30, 20)).toMatchObject({ crossed: true, steps: 29, burned: 600 });
    expect(burn(new Uint8Array(30 * 20), 30, 20)).toMatchObject({ crossed: false, burned: 0 });
  });

  it('crossing jumps from rare to likely around the threshold', () => {
    const rng = mulberry32(7);
    const low = crossingChance(PERCOLATION_THRESHOLD - 0.08, 80, 80, 60, rng);
    const high = crossingChance(PERCOLATION_THRESHOLD + 0.08, 80, 80, 60, rng);
    expect(low).toBeLessThan(0.15);
    expect(high).toBeGreaterThan(0.85);
  });

  it('fire only moves through touching trees', () => {
    const g = randomForest(40, 40, 0.6, mulberry32(3));
    const { time } = burn(g, 40, 40);
    for (let i = 0; i < g.length; i++) if (!g[i]) expect(time[i]).toBe(-1);
  });
});

describe('Wavefront routing', () => {
  it('finds shortest paths that match the distance numbers', () => {
    const w = 31, h = 21;
    const walls = makeMaze(w, h, mulberry32(11));
    const start = w + 1, target = (h - 2) * w + (w - 2);
    const d = waveDistances(walls, w, h, start);
    const path = tracePath(d, w, target)!;
    expect(path[0]).toBe(start);
    expect(path[path.length - 1]).toBe(target);
    expect(path.length - 1).toBe(d[target]);
    for (let k = 1; k < path.length; k++) {
      expect(walls[path[k]]).toBe(0);
      const a = path[k - 1], b = path[k];
      expect(Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w))).toBe(1);
    }
  });

  it('distance in an open room is the Manhattan distance; a sealed target has no path', () => {
    const w = 10, h = 8;
    const d = waveDistances(new Uint8Array(w * h), w, h, 0);
    expect(d[7 * w + 9]).toBe(16);
    const walls = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) walls[y * w + 5] = 1;
    expect(tracePath(waveDistances(walls, w, h, 0), w, 9)).toBeNull();
  });
});

describe('Evacuation', () => {
  it('everyone gets out, and a wider door is faster', () => {
    const time = (width: number) => {
      const ts: number[] = [];
      for (let s = 1; s <= 3; s++) {
        const e = new Evacuation(40, 30, { exitWidth: width, density: 0.35, rng: mulberry32(s) });
        ts.push(e.run());
        expect(e.remaining).toBe(0);
        expect(e.people.every((v) => v === 0)).toBe(true);
      }
      return ts.reduce((a, b) => a + b) / ts.length;
    };
    const t1 = time(1), t2 = time(2), t4 = time(4);
    expect(t2).toBeLessThan(t1 * 0.7);
    expect(t4).toBeLessThan(t2 * 0.8);
  });

  it('never puts two people on one square', () => {
    const e = new Evacuation(30, 20, { exitWidth: 2, density: 0.5, rng: mulberry32(5) });
    const start = e.remaining;
    let out = 0;
    for (let k = 0; k < 50; k++) {
      out += e.step();
      expect(e.people.filter((v) => v > 0).length).toBe(start - out);
    }
  });
});
