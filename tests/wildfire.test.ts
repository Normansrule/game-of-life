import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/engine/census';
import {
  Fuel, P_H, RiskMap, LiveFire, burnChance, elevationFromPixels, emptyLandscape, generateTerrain, runFire,
  scenarioFromJSON, scenarioToJSON, slopeFactor, spreadTable, windFactor,
} from '../src/engine/wildfire';

const calm = { speed: 0, towards: 0 };
const centroid = (arr: Int32Array, w: number) => {
  let sx = 0, sy = 0, n = 0;
  arr.forEach((t, i) => { if (t >= 0) { sx += i % w; sy += Math.floor(i / w); n++; } });
  return [sx / n, sy / n];
};

describe('Wildfire spread rule (Alexandridis et al. 2008)', () => {
  it('uses the published factors', () => {
    expect(burnChance(Fuel.Shrub, 1, calm, 0, 0, 30)).toBeCloseTo(P_H);
    expect(burnChance(Fuel.Forest, 2, calm, 0, 0, 30)).toBeCloseTo(0.58 * 1.4 * 1.3);
    expect(burnChance(Fuel.None, 2, calm, 0, 0, 30)).toBe(0);
    // Wind of 10 m/s: with the wind exp(0.45), against it exp(0.45 - 2.62).
    expect(windFactor({ speed: 10, towards: 90 }, 90)).toBeCloseTo(Math.exp(0.45));
    expect(windFactor({ speed: 10, towards: 90 }, 270)).toBeCloseTo(Math.exp(0.45 - 2.62));
    // A 45° climb multiplies the chance by exp(0.078 × 45); a 45° descent divides it.
    expect(slopeFactor(30, 30)).toBeCloseTo(Math.exp(3.51));
    expect(slopeFactor(-30, 30) * slopeFactor(30, 30)).toBeCloseTo(1);
  });

  it('with no wind on flat ground, spreads evenly round the ignition', () => {
    const land = emptyLandscape(61, 61);
    const r = runFire(land, spreadTable(land, calm), [30 * 61 + 30], mulberry32(1));
    const [cx, cy] = centroid(r.arrival, 61);
    expect(Math.abs(cx - 30)).toBeLessThan(1.5);
    expect(Math.abs(cy - 30)).toBeLessThan(1.5);
  });

  it('runs downwind faster than upwind', () => {
    const land = emptyLandscape(81, 41);
    const t = spreadTable(land, { speed: 8, towards: 90 });
    const f = new LiveFire(land, t, [20 * 81 + 40], mulberry32(2));
    for (let k = 0; k < 25; k++) f.advance();
    const [cx] = centroid(f.arrival, 81);
    expect(cx).toBeGreaterThan(45);
  });

  it('climbs uphill faster than it runs downhill', () => {
    const w = 81, h = 21;
    const land = emptyLandscape(w, h);
    land.fuel.fill(Fuel.Shrub);
    for (let i = 0; i < w * h; i++) land.elevation[i] = (i % w) * 10; // rising to the east, 10 m per 30 m cell
    const f = new LiveFire(land, spreadTable(land, calm), [10 * w + 40], mulberry32(3));
    for (let k = 0; k < 20; k++) f.advance();
    const [cx] = centroid(f.arrival, w);
    expect(cx).toBeGreaterThan(44);
  });

  it('is stopped by a firebreak with no gaps, and only when the break is on', () => {
    const w = 60, h = 40;
    const land = emptyLandscape(w, h);
    for (let y = 0; y < h; y++) land.breaks[y * w + 30] = 1;
    const fire = (withBreaks: boolean) => runFire(land, spreadTable(land, { speed: 10, towards: 90 }, withBreaks), [20 * w + 5], mulberry32(4));
    const on = fire(true), off = fire(false);
    for (let y = 0; y < h; y++) for (let x = 30; x < w; x++) expect(on.arrival[y * w + x]).toBe(-1);
    expect(off.burned).toBeGreaterThan(on.burned);
  });

  it('a diagonal break one cell wide leaks, because fire spreads to corners', () => {
    const n = 40;
    const land = emptyLandscape(n, n);
    for (let k = 0; k < n; k++) land.breaks[k * n + k] = 1;
    const r = runFire(land, spreadTable(land, calm), [n - 1], mulberry32(5));
    expect(r.arrival[(n - 1) * n]).toBeGreaterThanOrEqual(0);
  });
});

describe('Risk maps', () => {
  it('a home behind a firebreak is reached less often', () => {
    const w = 60, h = 30;
    const land = emptyLandscape(w, h);
    land.fuel.fill(Fuel.Grass);
    for (let y = 0; y < h; y++) { land.breaks[y * w + 30] = 1; land.breaks[y * w + 31] = 1; }
    const home = 15 * w + 45;
    const risk = (withBreaks: boolean) => {
      const t = spreadTable(land, { speed: 6, towards: 90 }, withBreaks);
      const m = new RiskMap(w * h, [home]);
      const rng = mulberry32(6);
      for (let k = 0; k < 40; k++) m.add(runFire(land, t, [15 * w + 5], rng));
      return m.watched()[0].chance;
    };
    expect(risk(true)).toBe(0);
    expect(risk(false)).toBeGreaterThan(0.2);
  });
});

describe('Terrain and scenario files', () => {
  it('generates terrain spanning the requested relief', () => {
    const e = generateTerrain(50, 40, 300, mulberry32(7));
    expect(Math.min(...e)).toBeCloseTo(0);
    expect(Math.max(...e)).toBeCloseTo(300);
  });

  it('reads elevation from a greyscale image', () => {
    const img = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]); // a 2 × 1 image: black, white
    const e = elevationFromPixels(img, 2, 1, 4, 2, 500);
    expect(Array.from(e)).toEqual([0, 0, 500, 500, 0, 0, 500, 500]);
  });

  it('saves and reopens a scenario, and rejects a damaged one', () => {
    const land = emptyLandscape(12, 8, 25);
    land.elevation.set(generateTerrain(12, 8, 100, mulberry32(8)));
    land.breaks[5] = 1;
    land.fuel[7] = Fuel.Grass;
    const s = scenarioFromJSON(scenarioToJSON({ land, wind: { speed: 5, towards: 45 }, ignitions: [3], homes: [50, 60] }));
    expect(s.land.cell).toBe(25);
    expect(Array.from(s.land.fuel)).toEqual(Array.from(land.fuel));
    expect(Array.from(s.land.breaks)).toEqual(Array.from(land.breaks));
    expect(s.homes).toEqual([50, 60]);
    expect(Math.abs(s.land.elevation[9] - land.elevation[9])).toBeLessThan(0.06);
    expect(() => scenarioFromJSON('{"format":"life-tree-fire","w":2,"h":2,"cell":30,"elevation":[0,0,0,0],"fuel":"0"}')).toThrow(/fuel/);
    expect(() => scenarioFromJSON('not json')).toThrow(/JSON/);
  });
});
