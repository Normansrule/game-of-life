/**
 * Site percolation on a square grid. Each site is open (a tree, a
 * susceptible person, a pore) with probability p. A fire lit along the west
 * edge spreads to open sites that share an edge with a burning one. On a large
 * grid it crosses to the east edge almost never below the threshold
 * p_c ≈ 0.5927 and almost always above it.
 */
export const PERCOLATION_THRESHOLD = 0.592746;

/** A random forest: 1 = tree, 0 = gap. */
export function randomForest(w: number, h: number, p: number, rng: () => number = Math.random): Uint8Array {
  const g = new Uint8Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = rng() < p ? 1 : 0;
  return g;
}

/**
 * Burn from the west edge. Returns the step at which each site burned
 * (-1 = never) and whether the fire reached the east edge.
 */
export function burn(g: Uint8Array, w: number, h: number): { time: Int32Array; crossed: boolean; burned: number; steps: number } {
  const time = new Int32Array(w * h).fill(-1);
  let front: number[] = [];
  for (let y = 0; y < h; y++) if (g[y * w]) { time[y * w] = 0; front.push(y * w); }
  let t = 0, burned = front.length, crossed = front.some((i) => i % w === w - 1);
  while (front.length) {
    const next: number[] = [];
    t++;
    for (const i of front) {
      const x = i % w, y = (i / w) | 0;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const j of nb) {
        if (j < 0 || !g[j] || time[j] >= 0) continue;
        time[j] = t;
        next.push(j);
        if (j % w === w - 1) crossed = true;
      }
    }
    burned += next.length;
    front = next;
  }
  return { time, crossed, burned, steps: t - 1 };
}

/** Share of random forests at density p that a west-edge fire crosses. */
export function crossingChance(p: number, w: number, h: number, trials: number, rng: () => number = Math.random): number {
  let n = 0;
  for (let k = 0; k < trials; k++) if (burn(randomForest(w, h, p, rng), w, h).crossed) n++;
  return n / trials;
}
