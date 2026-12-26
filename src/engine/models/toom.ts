/**
 * Reliable memory from unreliable parts. A grid stores one bit, every cell a
 * copy of it, and noise keeps flipping cells. Each step every cell votes.
 *
 * Toom's rule (1980): take the majority of yourself, your north neighbour and
 * your east neighbour. Any island of wrong cells, however shaped, is eaten
 * away from its south-west corner, so it shrinks and vanishes: the rule is an
 * "eroder". The grid keeps its bit even when the noise is biased towards
 * the other value.
 *
 * The symmetric rule, majority of yourself and your four neighbours, looks
 * fairer but is not an eroder: a 2 × 2 square of wrong cells outvotes its own
 * edges and never goes away. Biased noise piles up such squares until the
 * bit is lost.
 */
export type Vote = 'toom' | 'symmetric';

export function voteStep(g: Uint8Array, n: number, rule: Vote): Uint8Array {
  const out = new Uint8Array(g.length);
  for (let y = 0; y < n; y++) {
    const N = ((y + n - 1) % n) * n, S = ((y + 1) % n) * n, row = y * n;
    for (let x = 0; x < n; x++) {
      const E = (x + 1) % n, W = (x + n - 1) % n;
      const self = g[row + x];
      out[row + x] = rule === 'toom'
        ? (self + g[N + x] + g[row + E] >= 2 ? 1 : 0)
        : (self + g[N + x] + g[S + x] + g[row + E] + g[row + W] >= 3 ? 1 : 0);
    }
  }
  return out;
}

/** Noise that only ever turns 1s into 0s, at rate q: the hardest case for a stored 1. */
export function biasedNoise(g: Uint8Array, q: number, rng: () => number = Math.random): number {
  let flips = 0;
  for (let i = 0; i < g.length; i++) if (g[i] && rng() < q) { g[i] = 0; flips++; }
  return flips;
}

export const share = (g: Uint8Array) => g.reduce((a, b) => a + b, 0) / g.length;
