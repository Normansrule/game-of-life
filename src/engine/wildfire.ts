/**
 * Wildfire spread over terrain, after the cellular automaton of Alexandridis,
 * Vakalis, Siettos and Bafas (2008), "A cellular automata model for forest
 * fire spread prediction: the case of the wildfire that swept through Spetses
 * Island in 1990", Applied Mathematics and Computation 204, 191–201.
 *
 * Each cell is a square of land: no fuel (rock, water, road, a firebreak),
 * fuel not yet burned, burning, or burned out. Each step every burning cell
 * burns out, and lights each of its eight neighbours with probability
 *
 *   p = p_h (1 + p_veg) (1 + p_den) p_w p_s
 *
 * p_h is the chance on flat ground with no wind, p_veg and p_den adjust it
 * for the kind and density of vegetation, p_w for the wind and p_s for the
 * slope. The constants are the ones the authors fitted to the Spetses fire.
 */

/** What grows on a cell. None is anything that cannot burn: rock, water, a road, bare earth. */
export const Fuel = { None: 0, Grass: 1, Shrub: 2, Forest: 3 } as const;
/** How thickly it grows. */
export const Density = { Sparse: 0, Normal: 1, Dense: 2 } as const;

export const P_H = 0.58;
/** p_veg: agricultural land and grass, thickets and shrub, pine forest. */
export const P_VEG: Record<number, number> = { 1: -0.3, 2: 0, 3: 0.4 };
/** p_den: sparse, normal, dense. */
export const P_DEN: Record<number, number> = { 0: -0.4, 1: 0, 2: 0.3 };
export const WIND_C1 = 0.045, WIND_C2 = 0.131, SLOPE_A = 0.078;

export interface Landscape {
  w: number;
  h: number;
  /** Side of one cell in metres. */
  cell: number;
  /** Height of each cell above sea level, in metres. */
  elevation: Float32Array;
  fuel: Uint8Array;
  density: Uint8Array;
  /** Cleared lines: 1 where a firebreak removes the fuel. Kept apart from fuel so they can be compared on and off. */
  breaks: Uint8Array;
}

export interface Wind {
  /** Metres per second. */
  speed: number;
  /** The compass direction the wind blows towards, in degrees: 0 north, 90 east. */
  towards: number;
}

export function emptyLandscape(w: number, h: number, cell = 30): Landscape {
  return { w, h, cell, elevation: new Float32Array(w * h), fuel: new Uint8Array(w * h).fill(Fuel.Forest), density: new Uint8Array(w * h).fill(Density.Normal), breaks: new Uint8Array(w * h) };
}

// The eight neighbours, with the compass bearing from a cell to each (y grows southwards).
const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];
const BEARING = [0, 45, 90, 135, 180, 225, 270, 315];

/** The wind factor p_w for fire moving on a compass bearing (degrees). */
export function windFactor(wind: Wind, bearing: number): number {
  const cos = Math.cos(((bearing - wind.towards) * Math.PI) / 180);
  return Math.exp(WIND_C1 * wind.speed) * Math.exp(wind.speed * WIND_C2 * (cos - 1));
}

/** The slope factor p_s for fire climbing `rise` metres over `run` metres (negative rise is downhill). */
export function slopeFactor(rise: number, run: number): number {
  return Math.exp(SLOPE_A * ((Math.atan2(rise, run) * 180) / Math.PI));
}

/** The chance a burning cell lights a neighbour, before capping at 1. */
export function burnChance(fuel: number, density: number, wind: Wind, bearing: number, rise: number, run: number): number {
  if (fuel === Fuel.None) return 0;
  return P_H * (1 + P_VEG[fuel]) * (1 + P_DEN[density]) * windFactor(wind, bearing) * slopeFactor(rise, run);
}

/**
 * The spread chances from every cell to each of its eight neighbours, worked
 * out once per landscape and wind so that many fires can be run quickly.
 * Entry i * 8 + k is the chance that cell i, burning, lights its neighbour k.
 */
export function spreadTable(land: Landscape, wind: Wind, withBreaks = true): Float32Array {
  const { w, h, cell, elevation, fuel, density, breaks } = land;
  const t = new Float32Array(w * h * 8);
  const windK = BEARING.map((b) => windFactor(wind, b));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    for (let k = 0; k < 8; k++) {
      const nx = x + DX[k], ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      const f: number = withBreaks && breaks[j] ? Fuel.None : fuel[j];
      if (f === Fuel.None) continue;
      const run = k % 2 ? cell * Math.SQRT2 : cell;
      const p = P_H * (1 + P_VEG[f]) * (1 + P_DEN[density[j]]) * windK[k] * slopeFactor(elevation[j] - elevation[i], run);
      t[i * 8 + k] = Math.min(1, p);
    }
  }
  return t;
}

export interface FireResult {
  /** The step each cell caught fire (-1 never). Ignition cells are step 0. */
  arrival: Int32Array;
  burned: number;
  steps: number;
}

/**
 * Run one fire to the end. `onStep`, if given, sees the arrival array after
 * every step, for animation; returning false stops the fire early.
 */
export function runFire(land: Landscape, table: Float32Array, ignitions: number[], rng: () => number = Math.random, maxSteps = 100000): FireResult {
  const { w, h } = land;
  const arrival = new Int32Array(w * h).fill(-1);
  let front: number[] = [];
  for (const i of ignitions) {
    if (i < 0 || i >= w * h || arrival[i] >= 0) continue;
    if (land.fuel[i] === Fuel.None || land.breaks[i]) continue;
    arrival[i] = 0;
    front.push(i);
  }
  let burned = front.length, t = 0;
  while (front.length && t < maxSteps) {
    t++;
    const next: number[] = [];
    for (const i of front) {
      const x = i % w, y = (i / w) | 0;
      for (let k = 0; k < 8; k++) {
        const p = table[i * 8 + k];
        if (!p) continue;
        const j = (y + DY[k]) * w + x + DX[k];
        if (arrival[j] >= 0) continue;
        if (rng() < p) { arrival[j] = t; next.push(j); }
      }
    }
    burned += next.length;
    front = next;
  }
  return { arrival, burned, steps: t };
}

/** A fire that can be stepped one generation at a time, for animation. */
export class LiveFire {
  readonly arrival: Int32Array;
  front: number[] = [];
  step = 0;
  burned = 0;
  constructor(private land: Landscape, private table: Float32Array, ignitions: number[], private rng: () => number = Math.random) {
    this.arrival = new Int32Array(land.w * land.h).fill(-1);
    for (const i of ignitions) if (land.fuel[i] !== Fuel.None && !land.breaks[i] && this.arrival[i] < 0) { this.arrival[i] = 0; this.front.push(i); }
    this.burned = this.front.length;
  }
  get out(): boolean { return this.front.length === 0; }
  advance(): void {
    if (this.out) return;
    const w = this.land.w, next: number[] = [];
    this.step++;
    for (const i of this.front) {
      const x = i % w, y = (i / w) | 0;
      for (let k = 0; k < 8; k++) {
        const p = this.table[i * 8 + k];
        if (!p) continue;
        const j = (y + DY[k]) * w + x + DX[k];
        if (this.arrival[j] >= 0) continue;
        if (this.rng() < p) { this.arrival[j] = this.step; next.push(j); }
      }
    }
    this.burned += next.length;
    this.front = next;
  }
}

/** Running totals over many fires: how often each cell burned and when fire first reached it. */
export class RiskMap {
  readonly count: Uint16Array;
  readonly arrivals: number[][];
  runs = 0;
  totalBurned = 0;
  constructor(readonly size: number, readonly watch: number[] = []) {
    this.count = new Uint16Array(size);
    this.arrivals = watch.map(() => []);
  }
  add(r: FireResult): void {
    this.runs++;
    this.totalBurned += r.burned;
    for (let i = 0; i < this.size; i++) if (r.arrival[i] >= 0) this.count[i]++;
    this.watch.forEach((cell, k) => { if (r.arrival[cell] >= 0) this.arrivals[k].push(r.arrival[cell]); });
  }
  /** Share of fires that reached cell i. */
  chance(i: number): number { return this.runs ? this.count[i] / this.runs : 0; }
  /** For each watched cell: share of fires that reached it, and the median step they arrived (or null). */
  watched(): Array<{ chance: number; median: number | null }> {
    return this.arrivals.map((a) => {
      const s = [...a].sort((p, q) => p - q);
      return { chance: this.runs ? a.length / this.runs : 0, median: s.length ? s[s.length >> 1] : null };
    });
  }
  meanBurned(): number { return this.runs ? this.totalBurned / this.runs : 0; }
}

// ---------------------------------------------------------------- Terrain

/** Smooth random terrain from layered value noise, scaled to 0..relief metres. */
export function generateTerrain(w: number, h: number, relief: number, rng: () => number): Float32Array {
  const out = new Float32Array(w * h);
  let amp = 1, total = 0;
  for (let scale = 48; scale >= 3; scale = Math.floor(scale / 2), amp *= 0.5) {
    const gw = Math.ceil(w / scale) + 2, gh = Math.ceil(h / scale) + 2;
    const g = Float32Array.from({ length: gw * gh }, () => rng());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = x / scale, fy = y / scale, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const sx = smooth(fx - x0), sy = smooth(fy - y0);
      const a = g[y0 * gw + x0], b = g[y0 * gw + x0 + 1], c = g[(y0 + 1) * gw + x0], d = g[(y0 + 1) * gw + x0 + 1];
      out[y * w + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
    }
    total += amp;
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let i = 0; i < out.length; i++) out[i] = ((out[i] - lo) / Math.max(1e-9, hi - lo)) * relief;
  return out;
}
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Plausible fuel for a terrain: grass and farmland low down, shrub on the
 * slopes, forest on the hills, with a little noise. Valleys below `water`
 * metres are lakes.
 */
export function fuelFromTerrain(land: Landscape, rng: () => number, water = 0): void {
  let hi = 0;
  for (const v of land.elevation) hi = Math.max(hi, v);
  for (let i = 0; i < land.fuel.length; i++) {
    const e = land.elevation[i] / Math.max(1, hi) + (rng() - 0.5) * 0.25;
    land.fuel[i] = land.elevation[i] < water ? Fuel.None : e < 0.35 ? Fuel.Grass : e < 0.6 ? Fuel.Shrub : Fuel.Forest;
    const r = rng();
    land.density[i] = r < 0.2 ? Density.Sparse : r < 0.85 ? Density.Normal : Density.Dense;
  }
}

/**
 * Elevation from a greyscale image (RGBA pixels, as a canvas gives them),
 * resampled to the landscape grid: black is the lowest point, white is
 * `relief` metres higher.
 */
export function elevationFromPixels(rgba: ArrayLike<number>, iw: number, ih: number, w: number, h: number, relief: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = Math.min(iw - 1, Math.floor(((x + 0.5) / w) * iw)), py = Math.min(ih - 1, Math.floor(((y + 0.5) / h) * ih));
    const o = (py * iw + px) * 4;
    out[y * w + x] = ((0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]) / 255) * relief;
  }
  return out;
}

// ---------------------------------------------------------------- Scenarios

export interface Scenario {
  land: Landscape;
  wind: Wind;
  ignitions: number[];
  homes: number[];
}

/** A scenario as plain JSON, small enough to save as a file. */
export function scenarioToJSON(s: Scenario): string {
  const { land } = s;
  return JSON.stringify({
    format: 'life-tree-fire', version: 1,
    w: land.w, h: land.h, cell: land.cell,
    elevation: Array.from(land.elevation, (v) => Math.round(v * 10) / 10),
    fuel: Array.from(land.fuel).join(''),
    density: Array.from(land.density).join(''),
    breaks: Array.from(land.breaks).join(''),
    wind: s.wind, ignitions: s.ignitions, homes: s.homes,
  });
}

/** Reads a file made by scenarioToJSON. Throws an Error that says what is wrong. */
export function scenarioFromJSON(text: string): Scenario {
  let o: Record<string, unknown>;
  try { o = JSON.parse(text); } catch { throw new Error('This file is not JSON.'); }
  if (o.format !== 'life-tree-fire') throw new Error('This is not a Fire planner file.');
  const w = Number(o.w), h = Number(o.h), cell = Number(o.cell);
  if (!(w > 0 && h > 0 && w * h <= 1_000_000 && cell > 0)) throw new Error('The map size in this file is not valid.');
  const digits = (k: string, max: number) => {
    const s = String(o[k] ?? '');
    if (s.length !== w * h || !new RegExp(`^[0-${max}]*$`).test(s)) throw new Error(`The ${k} layer in this file is damaged.`);
    return Uint8Array.from(s, (c) => +c);
  };
  const el = o.elevation;
  if (!Array.isArray(el) || el.length !== w * h || !el.every((v) => typeof v === 'number' && Number.isFinite(v))) throw new Error('The elevation layer in this file is damaged.');
  const cells = (k: string) => (Array.isArray(o[k]) ? (o[k] as unknown[]).filter((v): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < w * h) : []);
  const wind = o.wind as Wind | undefined;
  return {
    land: { w, h, cell, elevation: Float32Array.from(el as number[]), fuel: digits('fuel', 3), density: digits('density', 2), breaks: digits('breaks', 1) },
    wind: { speed: Math.max(0, Math.min(40, Number(wind?.speed) || 0)), towards: ((Number(wind?.towards) || 0) % 360 + 360) % 360 },
    ignitions: cells('ignitions'),
    homes: cells('homes'),
  };
}
