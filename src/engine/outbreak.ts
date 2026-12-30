/**
 * Outbreak planner engine: a spatial SIR epidemic on a map of people.
 *
 * Each square of the map is empty or home to one person. Every day each
 * infectious person makes eight contacts: usually with the eight people
 * around them, but with a small chance ("travel") a contact goes to someone
 * anywhere on the map. Each contact with a susceptible person passes the
 * infection on with a fixed daily chance, set so that one case in a fully
 * susceptible place would infect R0 others on average. After `days` days a
 * case recovers and is immune.
 *
 * The response is what public health can do with a limited number of doses:
 * vaccinate people at random before anything happens, vaccinate the people
 * you choose (painted on the map), or wait and vaccinate a ring around each
 * case once it is found, as was done to eradicate smallpox. Cases can also be
 * isolated once found. Every strategy can be run many times with the same
 * random numbers and compared.
 */

export const Health = { Nobody: 0, Susceptible: 1, Infectious: 2, Recovered: 3, Vaccinated: 4 } as const;

export interface Population {
  w: number;
  h: number;
  /** 1 where someone lives. */
  people: Uint8Array;
}

export interface Disease {
  /** Basic reproduction number: cases caused by one case among people with no immunity. */
  r0: number;
  /** Days a case stays infectious. */
  days: number;
  /** Share of contacts made with someone anywhere on the map rather than a neighbour. */
  travel: number;
}

export type Strategy = 'none' | 'random' | 'ring' | 'mine';

export interface Response {
  strategy: Strategy;
  /** Doses available (for random and ring; your own plan uses what you painted). */
  doses: number;
  /** Ring radius in squares. */
  radius: number;
  /** Days from a case becoming infectious to it being found. */
  delay: number;
  /** Isolate cases once found, so they stop passing it on. */
  isolate: boolean;
  /** Your own plan: 1 where you chose to vaccinate. */
  painted: Uint8Array;
}

const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];

export function emptyPopulation(w: number, h: number): Population {
  return { w, h, people: new Uint8Array(w * h) };
}

export function countPeople(pop: Population): number {
  let n = 0;
  for (let i = 0; i < pop.people.length; i++) n += pop.people[i];
  return n;
}

/**
 * The average number of a person's eight daily contacts that land on someone,
 * the most people one case could ever reach in a day. On a grid it is less
 * than eight wherever there are empty squares.
 */
export function contactSlots(pop: Population, travel: number): number {
  const { w, h, people } = pop;
  const n = countPeople(pop);
  if (!n) return 0;
  const global = n / (w * h);
  let local = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!people[y * w + x]) continue;
    let k = 0;
    for (let d = 0; d < 8; d++) {
      const xx = x + DX[d], yy = y + DY[d];
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && people[yy * w + xx]) k++;
    }
    local += k / 8;
  }
  return 8 * ((1 - travel) * (local / n) + travel * global);
}

/**
 * The daily chance a contact passes the infection on, chosen so the average
 * case infects R0 people when everyone around is susceptible. If R0 is more
 * than the contacts allow, the chance is capped at "every contact, once".
 */
export function transmission(pop: Population, d: Disease) {
  const k = contactSlots(pop, d.travel);
  const perCase = k > 0 ? d.r0 / k : 0;
  const capped = perCase > 1;
  const q = Math.min(1, perCase);
  const daily = 1 - Math.pow(1 - q, 1 / Math.max(1, d.days));
  return { k, perContact: q, daily, capped };
}

/** The share that must be immune for each case to infect fewer than one, if everyone mixed freely. */
export const herdThreshold = (r0: number) => (r0 > 1 ? 1 - 1 / r0 : 0);

export class Outbreak {
  readonly state: Uint8Array;
  /** Day each person became infectious, or -1. */
  readonly infectedOn: Int32Array;
  day = 0;
  dosesUsed = 0;
  /** Everyone ever infected, the first cases included. */
  infected = 0;
  /** Infectious people each day, starting with day 0. */
  readonly curve: number[] = [];
  private active: number[] = [];
  private readonly daily: number;

  constructor(
    readonly pop: Population,
    readonly disease: Disease,
    readonly response: Response,
    firstCases: number[],
    private readonly rng: () => number,
  ) {
    const n = pop.w * pop.h;
    this.state = new Uint8Array(n);
    this.infectedOn = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) this.state[i] = pop.people[i] ? Health.Susceptible : Health.Nobody;
    this.daily = transmission(pop, disease).daily;
    const r = response;
    if (r.strategy === 'mine') {
      for (let i = 0; i < n; i++) if (r.painted[i] && this.state[i] === Health.Susceptible) { this.state[i] = Health.Vaccinated; this.dosesUsed++; }
    } else if (r.strategy === 'random' && r.doses > 0) {
      // A random sample of the population, drawn without replacement.
      const everyone: number[] = [];
      for (let i = 0; i < n; i++) if (this.state[i] === Health.Susceptible) everyone.push(i);
      const k = Math.min(r.doses, everyone.length);
      for (let j = 0; j < k; j++) {
        const t = j + Math.floor(rng() * (everyone.length - j));
        [everyone[j], everyone[t]] = [everyone[t], everyone[j]];
        this.state[everyone[j]] = Health.Vaccinated;
      }
      this.dosesUsed = k;
    }
    for (const i of firstCases) {
      if (this.state[i] !== Health.Susceptible) continue;
      this.state[i] = Health.Infectious;
      this.infectedOn[i] = 0;
      this.active.push(i);
      this.infected++;
    }
    this.curve.push(this.active.length);
  }

  get over(): boolean { return this.active.length === 0; }
  get ill(): number { return this.active.length; }

  /** One day. */
  step(): void {
    const { w, h } = this.pop;
    const { travel, days } = this.disease;
    const r = this.response;
    const rng = this.rng;
    const next: number[] = [];
    const n = w * h;
    for (const i of this.active) {
      const age = this.day - this.infectedOn[i];
      const found = age >= r.delay;
      if (!(r.isolate && found)) {
        const x = i % w, y = (i / w) | 0;
        for (let d = 0; d < 8; d++) {
          let j: number;
          if (travel > 0 && rng() < travel) j = (rng() * n) | 0;
          else {
            const xx = x + DX[d], yy = y + DY[d];
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            j = yy * w + xx;
          }
          if (this.state[j] === Health.Susceptible && rng() < this.daily) {
            this.state[j] = Health.Infectious;
            this.infectedOn[j] = this.day + 1;
            next.push(j);
            this.infected++;
          }
        }
      }
      if (r.strategy === 'ring' && age === r.delay) this.ring(i);
      if (age + 1 >= days) this.state[i] = Health.Recovered;
      else next.push(i);
    }
    this.active = next;
    this.day++;
    this.curve.push(this.active.length);
  }

  /** Vaccinate the susceptible people around a case that has just been found, nearest first, while doses last. */
  private ring(i: number): void {
    const { w, h } = this.pop;
    const r = this.response;
    const x = i % w, y = (i / w) | 0;
    for (let rad = 1; rad <= r.radius; rad++) {
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        if (this.dosesUsed >= r.doses) return;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx;
        if (this.state[j] === Health.Susceptible) { this.state[j] = Health.Vaccinated; this.dosesUsed++; }
      }
    }
  }
}

export interface OutbreakResult { infected: number; dosesUsed: number; days: number; curve: number[]; peak: number }

export function runOutbreak(pop: Population, d: Disease, r: Response, firstCases: number[], rng: () => number, maxDays = 2000): OutbreakResult {
  const o = new Outbreak(pop, d, r, firstCases, rng);
  while (!o.over && o.day < maxDays) o.step();
  return { infected: o.infected, dosesUsed: o.dosesUsed, days: o.day, curve: o.curve, peak: Math.max(...o.curve) };
}

/** Running totals over many outbreaks of one strategy. */
export class Tally {
  runs = 0;
  private infected: number[] = [];
  private doses = 0;
  private curveSum: number[] = [];
  constructor(readonly population: number) {}
  add(r: OutbreakResult): void {
    this.runs++;
    this.infected.push(r.infected);
    this.doses += r.dosesUsed;
    for (let t = 0; t < r.curve.length; t++) this.curveSum[t] = (this.curveSum[t] ?? 0) + r.curve[t];
  }
  meanInfected(): number { return this.infected.reduce((a, b) => a + b, 0) / Math.max(1, this.runs); }
  meanDoses(): number { return this.doses / Math.max(1, this.runs); }
  /** Share of outbreaks that reached more than `share` of the population. */
  chanceOver(share: number): number { return this.infected.filter((v) => v > share * this.population).length / Math.max(1, this.runs); }
  /** Average number ill on each day, over all runs (finished runs count as zero). */
  meanCurve(): number[] { return this.curveSum.map((v) => v / Math.max(1, this.runs)); }
}

/** Towns of different sizes in thinly settled country. */
export function generatePopulation(w: number, h: number, rng: () => number, towns = 6, countryside = 0.08): Population {
  const pop = emptyPopulation(w, h);
  const centres = Array.from({ length: towns }, (_, k) => ({
    x: 8 + rng() * (w - 16), y: 8 + rng() * (h - 16), r: (k === 0 ? 13 : 4 + rng() * 8),
  }));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let dens = countryside;
    for (const c of centres) {
      const d2 = ((x - c.x) ** 2 + (y - c.y) ** 2) / (c.r * c.r);
      dens = Math.max(dens, 0.92 * Math.exp(-d2 * 1.2));
    }
    if (rng() < dens) pop.people[y * w + x] = 1;
  }
  return pop;
}

// ---------------------------------------------------------------- Files

export interface OutbreakScenario {
  pop: Population;
  disease: Disease;
  response: Response;
  firstCases: number[];
}

const bits = (a: Uint8Array) => Array.from(a, (v) => (v ? '1' : '0')).join('');

export function outbreakToJSON(s: OutbreakScenario): string {
  const { pop, disease, response, firstCases } = s;
  return JSON.stringify({
    format: 'life-tree-outbreak', version: 1, w: pop.w, h: pop.h,
    people: bits(pop.people), vaccinated: bits(response.painted), firstCases,
    disease, response: { strategy: response.strategy, doses: response.doses, radius: response.radius, delay: response.delay, isolate: response.isolate },
  });
}

export function outbreakFromJSON(text: string): OutbreakScenario {
  let o: Record<string, unknown>;
  try { o = JSON.parse(text); } catch { throw new Error('This file is not JSON.'); }
  if (!o || o.format !== 'life-tree-outbreak') throw new Error('This is not an Outbreak planner file.');
  const w = Number(o.w), h = Number(o.h);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 4 || h < 4 || w * h > 1 << 20) throw new Error('The map size in this file is damaged.');
  const layer = (k: string) => {
    const s = o[k];
    if (typeof s !== 'string' || s.length !== w * h || /[^01]/.test(s)) throw new Error(`The ${k} layer in this file is damaged.`);
    return Uint8Array.from(s, (c) => (c === '1' ? 1 : 0));
  };
  const people = layer('people'), painted = layer('vaccinated');
  const d = (o.disease ?? {}) as Record<string, unknown>;
  const num = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
  const r = (o.response ?? {}) as Record<string, unknown>;
  const strategies: Strategy[] = ['none', 'random', 'ring', 'mine'];
  const firstCases = Array.isArray(o.firstCases) ? o.firstCases.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < w * h) : [];
  return {
    pop: { w, h, people },
    disease: { r0: num(d.r0, 0, 20, 2.5), days: Math.round(num(d.days, 1, 30, 5)), travel: num(d.travel, 0, 1, 0.02) },
    response: {
      strategy: strategies.includes(r.strategy as Strategy) ? (r.strategy as Strategy) : 'none',
      doses: Math.round(num(r.doses, 0, w * h, 0)), radius: Math.round(num(r.radius, 1, 10, 2)),
      delay: Math.round(num(r.delay, 0, 30, 2)), isolate: r.isolate === true, painted,
    },
    firstCases,
  };
}
