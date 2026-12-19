/**
 * Lee's wavefront router (1961). From the start, a wave spreads one square
 * per step through free squares; each square records the step at which the
 * wave first reached it. That number is its shortest walking distance, so
 * stepping back from the target to any neighbour numbered one less traces a
 * shortest path. Every square only looks at its neighbours: breadth-first
 * search, done by all the squares at once.
 */

/** Distances from `start` through free squares (wall = 1), -1 = unreachable. */
export function waveDistances(walls: Uint8Array, w: number, h: number, start: number): Int32Array {
  const d = new Int32Array(w * h).fill(-1);
  if (walls[start]) return d;
  d[start] = 0;
  let front = [start];
  let t = 0;
  while (front.length) {
    t++;
    const next: number[] = [];
    for (const i of front) {
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= w * h || walls[j] || d[j] >= 0) continue;
        d[j] = t;
        next.push(j);
      }
    }
    front = next;
  }
  return d;
}

/** A shortest path from start to target (both included), or null if walled off. */
export function tracePath(d: Int32Array, w: number, target: number): number[] | null {
  if (d[target] < 0) return null;
  const path = [target];
  let i = target;
  while (d[i] > 0) {
    const x = i % w;
    const prev = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].find((j) => j >= 0 && j < d.length && d[j] === d[i] - 1)!;
    path.push(prev);
    i = prev;
  }
  return path.reverse();
}

/**
 * A random maze of corridors (a depth-first "recursive backtracker") on a grid
 * of odd size, with a few extra openings so there is more than one route.
 */
export function makeMaze(w: number, h: number, rng: () => number = Math.random, extra = 0.08): Uint8Array {
  const walls = new Uint8Array(w * h).fill(1);
  const stack = [w + 1];
  walls[w + 1] = 0;
  while (stack.length) {
    const i = stack[stack.length - 1];
    const x = i % w, y = (i / w) | 0;
    const opts = ([[2, 0], [-2, 0], [0, 2], [0, -2]] as const).filter(([dx, dy]) => x + dx > 0 && x + dx < w - 1 && y + dy > 0 && y + dy < h - 1 && walls[(y + dy) * w + x + dx]);
    if (!opts.length) { stack.pop(); continue; }
    const [dx, dy] = opts[Math.floor(rng() * opts.length)];
    walls[(y + dy / 2) * w + x + dx / 2] = 0;
    walls[(y + dy) * w + x + dx] = 0;
    stack.push((y + dy) * w + x + dx);
  }
  // Knock out some inner walls so the wave has choices to make.
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) if (walls[y * w + x] && (x + y) % 2 === 1 && rng() < extra) walls[y * w + x] = 0;
  return walls;
}
