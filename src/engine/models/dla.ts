/**
 * Diffusion-limited aggregation (Witten and Sander, 1981). A seed sits in
 * the middle. One at a time, particles wander in from far away by random
 * walk, and a particle that touches the cluster sticks there (with
 * probability `stick`; otherwise it keeps wandering). The result is a
 * branching fractal like lightning, mineral dendrites, frost on glass and
 * metal deposited by electrolysis.
 */
export class Aggregate {
  readonly grid: Uint8Array;
  /** The order in which each site joined (0 = not in the cluster). */
  readonly order: Int32Array;
  size = 1;
  radius = 0;
  private cx: number; private cy: number;
  private sumR2 = 0;
  constructor(readonly w: number, readonly h: number, public stick = 1, private rng: () => number = Math.random) {
    this.grid = new Uint8Array(w * h);
    this.order = new Int32Array(w * h);
    this.cx = w >> 1; this.cy = h >> 1;
    const i = this.cy * w + this.cx;
    this.grid[i] = 1; this.order[i] = 1;
  }

  /** True once the cluster comes close to the edge of the grid. */
  get full(): boolean { return this.radius + 4 >= Math.min(this.cx, this.cy) - 1; }

  private touching(x: number, y: number): boolean {
    const g = this.grid, w = this.w;
    return !!(g[y * w + x - 1] || g[y * w + x + 1] || g[(y - 1) * w + x] || g[(y + 1) * w + x]);
  }

  /** Release one particle and walk it until it sticks. Returns false if the grid is full. */
  add(): boolean {
    if (this.full) return false;
    const rng = this.rng;
    const launch = this.radius + 3, kill = Math.min(this.radius * 2 + 12, Math.min(this.cx, this.cy) - 1);
    for (;;) {
      const a = rng() * 2 * Math.PI;
      let x = Math.round(this.cx + launch * Math.cos(a)), y = Math.round(this.cy + launch * Math.sin(a));
      for (;;) {
        const r = rng();
        if (r < 0.25) x++; else if (r < 0.5) x--; else if (r < 0.75) y++; else y--;
        const dx = x - this.cx, dy = y - this.cy;
        if (dx * dx + dy * dy > kill * kill) break; // wandered off: release a new one
        if (this.grid[y * this.w + x]) continue;
        if (this.touching(x, y) && rng() < this.stick) {
          const i = y * this.w + x;
          this.grid[i] = 1;
          this.order[i] = ++this.size;
          this.sumR2 += dx * dx + dy * dy;
          this.radius = Math.max(this.radius, Math.ceil(Math.sqrt(dx * dx + dy * dy)));
          return true;
        }
      }
    }
  }

  /** Root-mean-square distance of the cluster's sites from the seed. */
  gyration(): number { return Math.sqrt(this.sumR2 / Math.max(1, this.size)); }
}

/**
 * Estimate the fractal dimension D from (radius, size) samples taken as the
 * cluster grows: size grows like radius^D, so D is the slope of log size
 * against log radius. A filled disc gives 2, a line gives 1; DLA gives about 1.71.
 */
export function fractalDimension(samples: Array<[number, number]>): number {
  const pts = samples.filter(([r, n]) => r > 0 && n > 0).map(([r, n]) => [Math.log(r), Math.log(n)]);
  const m = pts.length;
  const mx = pts.reduce((a, p) => a + p[0], 0) / m, my = pts.reduce((a, p) => a + p[1], 0) / m;
  let num = 0, den = 0;
  for (const [x, y] of pts) { num += (x - mx) * (y - my); den += (x - mx) ** 2; }
  return num / den;
}
