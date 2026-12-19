/**
 * The Deep time engine: a Hashlife universe that answers requests with a
 * snapshot of what is on screen. It runs inside a Web Worker (see
 * src/ui/deepWorker.ts) so a jump of 2^50 generations never freezes the page,
 * and in-thread as a fallback and in tests.
 */
import { Hashlife } from './hashlife';
import type { Cell } from './life';
import { parseMacrocell, toMacrocell } from './macrocell';

export interface DeepView {
  cx: number;
  cy: number;
  /** Screen pixels per cell; below 1 a pixel covers many cells. */
  cellPx: number;
  /** Canvas size in CSS pixels. */
  W: number;
  H: number;
}

interface Base { id: number; view: DeepView; follow: boolean }
export type DeepRequest =
  | (Base & { op: 'load'; cells: Cell[] })
  | (Base & { op: 'advance'; gens: number })
  | (Base & { op: 'macrocell'; text: string })
  | (Base & { op: 'save' })
  | (Base & { op: 'view' });

export interface DeepSnapshot {
  id: number;
  op: DeepRequest['op'];
  generation: number;
  population: number;
  bounds: { x0: number; y0: number; x1: number; y1: number } | null;
  level: number;
  nodes: number;
  hits: number;
  misses: number;
  /** Time the last load or advance took, in ms. */
  ms: number;
  /** The view the squares were collected for (refitted when following). */
  view: DeepView;
  /** Squares no smaller than this many cells. */
  minSize: number;
  /** Flat [x, y, size, density, ...] for every occupied square in view. */
  squares: Float64Array;
  /** True when the square budget ran out before the view was covered. */
  truncated: boolean;
  /** The rule the universe runs. */
  rule: string;
  /** For 'save': the universe as a Macrocell file. */
  text?: string;
  /** Set when the request failed; the universe is unchanged. */
  error?: string;
}

/** Most squares one snapshot carries: 4 numbers each, so 2.4 MB at most. */
export const MAX_SQUARES = 75_000;

/** Fit a bounding box into a W × H canvas with a margin, at most 16 px a cell. */
export function fitView(b: NonNullable<DeepSnapshot['bounds']>, W: number, H: number): Pick<DeepView, 'cx' | 'cy' | 'cellPx'> {
  const w = b.x1 - b.x0 + 1, hh = b.y1 - b.y0 + 1;
  return {
    cellPx: Math.min(16, (W * 0.85) / w, (H * 0.85) / hh),
    cx: (b.x0 + b.x1 + 1) / 2,
    cy: (b.y0 + b.y1 + 1) / 2,
  };
}

export class DeepCore {
  life = new Hashlife();
  rule = 'B3/S23';
  private ms = 0;

  handle(req: DeepRequest): DeepSnapshot {
    let error: string | undefined;
    let text: string | undefined;
    try {
      text = this.apply(req);
    } catch (e) {
      error = (e as Error).message;
    }
    return { ...this.snapshot(req), text, error };
  }

  private apply(req: DeepRequest): string | undefined {
    const t0 = performance.now();
    if (req.op === 'load') {
      this.life = new Hashlife();
      this.rule = 'B3/S23';
      this.life.load(req.cells);
      this.ms = performance.now() - t0;
    } else if (req.op === 'macrocell') {
      // Parse into a fresh universe first, so a bad file leaves the old one alone.
      const rule = /^#R\s*(\S+)/m.exec(req.text)?.[1] ?? 'B3/S23';
      const life = new Hashlife(rule);
      const mc = parseMacrocell(req.text, life);
      life.root = mc.root;
      life.generation = mc.generation;
      this.life = life;
      this.rule = rule;
      this.ms = performance.now() - t0;
    } else if (req.op === 'advance') {
      this.life.advance(req.gens);
      this.ms = performance.now() - t0;
    } else if (req.op === 'save') {
      return toMacrocell(this.life, this.rule);
    }
    return undefined;
  }

  private snapshot(req: DeepRequest): DeepSnapshot {
    const life = this.life;
    const bounds = life.bounds();
    const view = { ...req.view };
    if (req.follow && bounds) Object.assign(view, fitView(bounds, view.W, view.H));
    return { id: req.id, op: req.op, generation: life.generation, population: life.population, bounds, level: life.root.k, nodes: life.nodeCount, hits: life.stats.hits, misses: life.stats.misses, ms: this.ms, view, rule: this.rule, ...this.squares(view) };
  }

  /** Every occupied square in view, down to about one screen pixel. */
  private squares(v: DeepView): { minSize: number; squares: Float64Array; truncated: boolean } {
    const px = v.cellPx;
    const x0 = v.cx - v.W / 2 / px, y0 = v.cy - v.H / 2 / px;
    const rect = { x0: x0 - 1, y0: y0 - 1, x1: x0 + v.W / px + 1, y1: y0 + v.H / px + 1 };
    // Coarsen until the squares fit the budget; a pattern bigger than the
    // screen at one-pixel detail would otherwise send millions of them.
    let minSize = Math.max(1, 2 ** Math.floor(Math.log2(Math.max(1, 1 / px))));
    for (;;) {
      const out: number[] = [];
      let full = false;
      try {
        this.life.visit(minSize, rect, (x, y, s, d) => {
          if (out.length >= MAX_SQUARES * 4) { full = true; throw out; }
          out.push(x, y, s, d);
        });
      } catch (e) {
        if (e !== out) throw e;
      }
      if (!full || minSize >= 2 ** 40) return { minSize, squares: Float64Array.from(out), truncated: full };
      minSize *= 2;
    }
  }
}
