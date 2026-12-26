/**
 * The voter model: each moment one random person copies the opinion of one
 * random neighbour. There is no persuasion and no majority pressure, just
 * imitation. Opinions drift, regions coarsen, and on a finite grid everyone
 * eventually agrees, on an opinion chosen by chance in proportion to its
 * starting share.
 *
 * Add a few zealots who never change their minds and the outcome stops
 * being chance: if all the zealots hold opinion 1, everyone else ends up
 * holding it too, however few zealots there are. Every copy of a zealot is
 * a step towards their side that can never be undone at its source.
 */
export class Voters {
  readonly opinion: Uint8Array;
  readonly zealot: Uint8Array;
  sweeps = 0;
  constructor(readonly n: number, zealots: number, private rng: () => number = Math.random, start = 0.5) {
    this.opinion = new Uint8Array(n * n);
    this.zealot = new Uint8Array(n * n);
    for (let i = 0; i < this.opinion.length; i++) {
      if (rng() < zealots) { this.zealot[i] = 1; this.opinion[i] = 1; }
      else this.opinion[i] = rng() < start ? 1 : 0;
    }
  }

  /** One sweep: as many copying moments as there are people. */
  sweep(): void {
    const n = this.n, N = n * n, o = this.opinion, z = this.zealot, rng = this.rng;
    for (let k = 0; k < N; k++) {
      const i = (rng() * N) | 0;
      if (z[i]) continue;
      const x = i % n, y = (i / n) | 0, r = (rng() * 4) | 0;
      const j = r === 0 ? y * n + ((x + 1) % n) : r === 1 ? y * n + ((x + n - 1) % n) : r === 2 ? ((y + 1) % n) * n + x : ((y + n - 1) % n) * n + x;
      o[i] = o[j];
    }
    this.sweeps++;
  }

  share(): number { return this.opinion.reduce((a, b) => a + b, 0) / this.opinion.length; }
}
