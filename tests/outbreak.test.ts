import { describe, expect, it } from 'vitest';
import {
  type Disease, Health, Outbreak, type Response, Tally, countPeople, emptyPopulation, generatePopulation,
  herdThreshold, outbreakFromJSON, outbreakToJSON, runOutbreak, transmission,
} from '../src/engine/outbreak';
import { mulberry32 } from '../src/engine/census';

const full = (w: number, h: number) => { const p = emptyPopulation(w, h); p.people.fill(1); return p; };
const plan = (n: number, over: Partial<Response> = {}): Response => ({ strategy: 'none', doses: 0, radius: 2, delay: 2, isolate: false, painted: new Uint8Array(n), ...over });

describe('outbreak planner', () => {
  it('sets the contact chance so one case infects R0 people', () => {
    const pop = full(40, 40);
    const t = transmission(pop, { r0: 3, days: 5, travel: 0 });
    expect(t.k).toBeGreaterThan(7.5); // nearly eight neighbours, less at the edges
    expect(t.perContact * t.k).toBeCloseTo(3, 6);
    expect(1 - Math.pow(1 - t.daily, 5)).toBeCloseTo(t.perContact, 6);
    expect(transmission(pop, { r0: 12, days: 5, travel: 0 }).capped).toBe(true);
    expect(herdThreshold(4)).toBeCloseTo(0.75);
    expect(herdThreshold(0.8)).toBe(0);
  });

  it('dies out when each case infects fewer than one', () => {
    const pop = full(60, 60);
    const t = new Tally(countPeople(pop));
    for (let k = 0; k < 40; k++) t.add(runOutbreak(pop, { r0: 0.7, days: 5, travel: 0.02 }, plan(3600), [30 * 60 + 30], mulberry32(k)));
    expect(t.meanInfected()).toBeLessThan(10);
  });

  it('a wall of vaccinated people stops local spread, but travel jumps it', () => {
    const w = 60, h = 30, pop = full(w, h);
    const painted = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { painted[y * w + 20] = 1; painted[y * w + 21] = 1; }
    const beyond = (o: Outbreak) => { let c = 0; for (let y = 0; y < h; y++) for (let x = 22; x < w; x++) if (o.state[y * w + x] !== Health.Susceptible) c++; return c; };
    const run = (travel: number) => {
      let total = 0;
      for (let k = 0; k < 10; k++) {
        const o = new Outbreak(pop, { r0: 5, days: 5, travel }, plan(w * h, { strategy: 'mine', painted }), [15 * w + 5], mulberry32(k));
        while (!o.over) o.step();
        total += beyond(o);
      }
      return total;
    };
    expect(run(0)).toBe(0);
    expect(run(0.05)).toBeGreaterThan(100);
  });

  it('repeats exactly with the same random numbers', () => {
    const pop = generatePopulation(80, 50, mulberry32(4));
    const d: Disease = { r0: 2.5, days: 5, travel: 0.03 };
    const a = runOutbreak(pop, d, plan(4000, { strategy: 'random', doses: 300 }), [], mulberry32(9));
    const first = (() => { for (let i = 0; i < 4000; i++) if (pop.people[i]) return i; return 0; })();
    const b = runOutbreak(pop, d, plan(4000, { strategy: 'random', doses: 300 }), [first], mulberry32(9));
    const c = runOutbreak(pop, d, plan(4000, { strategy: 'random', doses: 300 }), [first], mulberry32(9));
    expect(a.infected).toBe(0); // no first case, no outbreak
    expect(b).toEqual(c);
  });

  it('vaccinating at random past the threshold shrinks outbreaks', () => {
    const pop = full(50, 50), n = 2500;
    const d: Disease = { r0: 3, days: 5, travel: 0.1 };
    const none = new Tally(n), vax = new Tally(n);
    for (let k = 0; k < 20; k++) {
      none.add(runOutbreak(pop, d, plan(n), [1275], mulberry32(k)));
      vax.add(runOutbreak(pop, d, plan(n, { strategy: 'random', doses: Math.round(n * 0.75) }), [1275], mulberry32(k)));
    }
    expect(none.meanInfected()).toBeGreaterThan(n * 0.3);
    expect(vax.meanInfected()).toBeLessThan(none.meanInfected() / 10);
    expect(vax.meanDoses()).toBe(Math.round(n * 0.75));
  });

  it('ring vaccination never uses more doses than it has, and beats doing nothing', () => {
    const pop = full(60, 60), n = 3600;
    const d: Disease = { r0: 2.5, days: 6, travel: 0 };
    const none = new Tally(n), ring = new Tally(n);
    for (let k = 0; k < 20; k++) {
      none.add(runOutbreak(pop, d, plan(n), [1830], mulberry32(k)));
      const r = runOutbreak(pop, d, plan(n, { strategy: 'ring', doses: 400, radius: 2, delay: 1 }), [1830], mulberry32(k));
      expect(r.dosesUsed).toBeLessThanOrEqual(400);
      ring.add(r);
    }
    expect(ring.meanInfected()).toBeLessThan(none.meanInfected() / 2);
  });

  it('isolating every case at once stops all spread', () => {
    const pop = full(30, 30);
    const r = runOutbreak(pop, { r0: 6, days: 5, travel: 0.1 }, plan(900, { isolate: true, delay: 0 }), [100, 500], mulberry32(1));
    expect(r.infected).toBe(2);
  });

  it('makes towns in open country', () => {
    const pop = generatePopulation(120, 80, mulberry32(2));
    const share = countPeople(pop) / (120 * 80);
    expect(share).toBeGreaterThan(0.12);
    expect(share).toBeLessThan(0.6);
    let best = 0;
    for (let y = 5; y < 75; y += 5) for (let x = 5; x < 115; x += 5) {
      let c = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) c += pop.people[(y + dy) * 120 + x + dx];
      best = Math.max(best, c / 49);
    }
    expect(best).toBeGreaterThan(0.7);
  });

  it('saves and opens scenarios, and refuses damaged ones', () => {
    const pop = generatePopulation(20, 10, mulberry32(5));
    const painted = new Uint8Array(200); painted[7] = 1;
    const s = { pop, disease: { r0: 3.2, days: 7, travel: 0.04 }, response: plan(200, { strategy: 'ring' as const, doses: 50, radius: 3, delay: 4, isolate: true, painted }), firstCases: [12, 40] };
    const back = outbreakFromJSON(outbreakToJSON(s));
    expect(Array.from(back.pop.people)).toEqual(Array.from(pop.people));
    expect(back.response.painted[7]).toBe(1);
    expect(back.disease).toEqual(s.disease);
    expect(back.response.strategy).toBe('ring');
    expect(back.response.isolate).toBe(true);
    expect(back.firstCases).toEqual([12, 40]);
    expect(() => outbreakFromJSON('nope')).toThrow('not JSON');
    expect(() => outbreakFromJSON('{"format":"life-tree-fire"}')).toThrow('not an Outbreak planner file');
    const bad = JSON.parse(outbreakToJSON(s)); bad.people = bad.people.slice(1);
    expect(() => outbreakFromJSON(JSON.stringify(bad))).toThrow('people layer');
  });
});
