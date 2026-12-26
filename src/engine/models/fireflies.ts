/**
 * Fireflies that synchronise: pulse-coupled oscillators on a grid, after
 * Mirollo and Strogatz (1990). Each firefly has a phase that climbs steadily
 * from 0 to 1; at 1 it flashes and starts again. Seeing a neighbour flash
 * gives its charge a small kick ε, so it flashes a little sooner. Charge is a
 * concave function of phase (it rises fast, then levels off), so a kick
 * moves a firefly that is nearly ready further ahead in time than one that
 * has just flashed. That asymmetry is what pulls them together: fireflies
 * close to flashing get dragged into the same flash, and once two flash
 * together they stay together.
 */
const B = 3;
const charge = (phase: number) => Math.log1p((Math.exp(B) - 1) * phase) / B;
const phaseOf = (x: number) => Math.expm1(B * x) / (Math.exp(B) - 1);

export class Fireflies {
  readonly phase: Float64Array;
  /** 1 for fireflies that flashed in the last step. */
  readonly flashed: Uint8Array;
  generation = 0;
  constructor(readonly n: number, public coupling: number, public speed = 0.02, rng: () => number = Math.random) {
    this.phase = new Float64Array(n * n);
    for (let i = 0; i < this.phase.length; i++) this.phase[i] = rng();
    this.flashed = new Uint8Array(n * n);
  }

  step(): number {
    const n = this.n, ph = this.phase, fl = this.flashed;
    fl.fill(0);
    const queue: number[] = [];
    for (let i = 0; i < ph.length; i++) {
      ph[i] += this.speed;
      if (ph[i] >= 1) { fl[i] = 1; queue.push(i); }
    }
    // A flash can push a neighbour over the edge, whose flash can push the next: let it cascade.
    while (queue.length) {
      const i = queue.pop()!;
      const x = i % n, y = (i / n) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const j = ((y + dy + n) % n) * n + ((x + dx + n) % n);
        if (fl[j]) continue;
        const c = charge(ph[j]) + this.coupling;
        if (c >= 1) { fl[j] = 1; queue.push(j); } else ph[j] = phaseOf(c);
      }
    }
    let count = 0;
    for (let i = 0; i < ph.length; i++) if (fl[i]) { ph[i] = 0; count++; }
    this.generation++;
    return count;
  }

  /** How synchronised they are: 0 for phases spread evenly round the cycle, 1 for all in step. */
  order(): number {
    let c = 0, s = 0;
    for (const p of this.phase) { c += Math.cos(2 * Math.PI * p); s += Math.sin(2 * Math.PI * p); }
    return Math.hypot(c, s) / this.phase.length;
  }
}
