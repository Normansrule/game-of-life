/**
 * The Ising model of a magnet: a grid of spins, each pointing up (+1) or
 * down (-1), on a torus. Neighbouring spins that agree have lower energy.
 * Metropolis dynamics: pick a random spin and flip it if that lowers the
 * energy; if it raises the energy by ΔE, flip it anyway with probability
 * e^(-ΔE/T). Below the critical temperature T_c = 2 / ln(1 + √2) ≈ 2.269
 * the spins line up into a magnet; above it they stay disordered.
 */
export const ISING_TC = 2 / Math.log(1 + Math.SQRT2);

export class Ising {
  readonly spins: Int8Array;
  private acceptCache = { t: NaN, p4: 0, p8: 0 };
  constructor(readonly n: number, public temperature: number, private rng: () => number = Math.random, start: 'random' | 'up' = 'random') {
    this.spins = new Int8Array(n * n);
    for (let i = 0; i < this.spins.length; i++) this.spins[i] = start === 'up' || rng() < 0.5 ? 1 : -1;
  }

  /** Sum of the four neighbours of site i, wrapping round the edges. */
  private neighbours(i: number): number {
    const n = this.n, s = this.spins, x = i % n, y = (i / n) | 0;
    return s[y * n + ((x + 1) % n)] + s[y * n + ((x + n - 1) % n)] + s[((y + 1) % n) * n + x] + s[((y + n - 1) % n) * n + x];
  }

  /** One sweep: as many flip attempts as there are spins. Returns the number of flips. */
  sweep(): number {
    const c = this.acceptCache;
    if (c.t !== this.temperature) {
      // ΔE can only be 0, ±4 or ±8, so the two uphill probabilities are worked out once.
      c.t = this.temperature;
      c.p4 = Math.exp(-4 / this.temperature);
      c.p8 = Math.exp(-8 / this.temperature);
    }
    let flips = 0;
    const N = this.spins.length;
    for (let k = 0; k < N; k++) {
      const i = (this.rng() * N) | 0;
      const dE = 2 * this.spins[i] * this.neighbours(i);
      if (dE <= 0 || this.rng() < (dE === 4 ? c.p4 : c.p8)) { this.spins[i] = -this.spins[i] as -1 | 1; flips++; }
    }
    return flips;
  }

  /** Average spin, from -1 (all down) to +1 (all up). */
  magnetisation(): number {
    let m = 0;
    for (const s of this.spins) m += s;
    return m / this.spins.length;
  }

  /** Energy per spin: -2 when every spin agrees, 0 on average when they are random. */
  energy(): number {
    const n = this.n, s = this.spins;
    let e = 0;
    for (let i = 0; i < s.length; i++) {
      const x = i % n, y = (i / n) | 0;
      e -= s[i] * (s[y * n + ((x + 1) % n)] + s[((y + 1) % n) * n + x]);
    }
    return e / s.length;
  }
}
