/**
 * A floor-field evacuation model, the cellular automaton family used to check
 * building and stadium designs (Burstedde et al. 2001, Kirchner and Schadschneider 2002).
 * The static floor field is the walking distance to the nearest exit square.
 * Each step, in random order, every person moves to the free neighbouring
 * square (of eight) with the smallest distance, if it is smaller than their own.
 * People standing on an exit square leave.
 */
export class Evacuation {
  /** 1 = wall. */
  walls: Uint8Array;
  /** Person id + 1 on each square, 0 = empty. */
  people: Int32Array;
  /** Walking distance to the nearest exit; Infinity behind walls. */
  field: Float64Array;
  exits: number[] = [];
  remaining = 0;
  generation = 0;
  private rng: () => number;

  constructor(readonly w: number, readonly h: number, opts: { exitWidth: number; density: number; rng?: () => number }) {
    this.rng = opts.rng ?? Math.random;
    this.walls = new Uint8Array(w * h);
    this.people = new Int32Array(w * h);
    // A rectangular room with a wall all round and a door centred in the east wall.
    for (let x = 0; x < w; x++) { this.walls[x] = 1; this.walls[(h - 1) * w + x] = 1; }
    for (let y = 0; y < h; y++) { this.walls[y * w] = 1; this.walls[y * w + w - 1] = 1; }
    const width = Math.max(1, Math.min(h - 2, Math.round(opts.exitWidth)));
    const y0 = Math.floor((h - width) / 2);
    for (let y = y0; y < y0 + width; y++) { const i = y * w + w - 1; this.walls[i] = 0; this.exits.push(i); }
    this.field = this.floorField();
    let id = 0;
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 2; x++) if (this.rng() < opts.density) { this.people[y * w + x] = ++id; }
    this.remaining = id;
  }

  /** Distance to the nearest exit, with diagonal steps costing √2. */
  private floorField(): Float64Array {
    const { w, h, walls } = this;
    const d = new Float64Array(w * h).fill(Infinity);
    // Dijkstra on a small grid: a sorted frontier is plenty fast.
    let frontier = this.exits.map((i) => { d[i] = 0; return i; });
    while (frontier.length) {
      const next = new Set<number>();
      for (const i of frontier) {
        const x = i % w, y = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            const j = yy * w + xx;
            if (walls[j]) continue;
            // No cutting corners past a wall.
            if (dx && dy && (walls[y * w + xx] || walls[yy * w + x])) continue;
            const nd = d[i] + (dx && dy ? Math.SQRT2 : 1);
            if (nd < d[j] - 1e-9) { d[j] = nd; next.add(j); }
          }
      }
      frontier = [...next];
    }
    return d;
  }

  /** One step. Returns how many people left through the door. */
  step(): number {
    const { w, people, walls, field, rng } = this;
    let left = 0;
    for (const i of this.exits) if (people[i]) { people[i] = 0; left++; }
    const occupied: number[] = [];
    for (let i = 0; i < people.length; i++) if (people[i]) occupied.push(i);
    // Random order, so nobody always wins the race for a square.
    for (let k = occupied.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [occupied[k], occupied[j]] = [occupied[j], occupied[k]]; }
    for (const i of occupied) {
      const x = i % w, y = (i / w) | 0;
      let best = -1, bestD = field[i];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const j = (y + dy) * w + x + dx;
          if (j < 0 || j >= people.length || walls[j] || people[j]) continue;
          if (dx && dy && (walls[y * w + x + dx] || walls[(y + dy) * w + x])) continue;
          if (field[j] < bestD - 1e-9 || (Math.abs(field[j] - bestD) < 1e-9 && best >= 0 && rng() < 0.5)) { best = j; bestD = field[j]; }
        }
      if (best >= 0) { people[best] = people[i]; people[i] = 0; }
    }
    this.remaining -= left;
    this.generation++;
    return left;
  }

  /** Run until the room is empty (or `limit` steps); returns the steps taken. */
  run(limit = 10_000): number {
    while (this.remaining > 0 && this.generation < limit) this.step();
    return this.generation;
  }
}
