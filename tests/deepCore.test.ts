import { describe, expect, it } from 'vitest';
import { DeepCore, MAX_SQUARES, fitView } from '../src/engine/deepCore';
import { Hashlife } from '../src/engine/hashlife';
import { patternCells } from '../src/engine/patterns';

const view = { cx: 0, cy: 0, cellPx: 4, W: 800, H: 600 };

describe('Deep time engine', () => {
  it('matches Hashlife run directly, and follows the pattern', () => {
    const core = new DeepCore();
    core.handle({ id: 1, op: 'load', cells: patternCells('gosper'), view, follow: true });
    const s = core.handle({ id: 2, op: 'advance', gens: 2 ** 12, view, follow: true });
    const ref = new Hashlife();
    ref.load(patternCells('gosper'));
    ref.advance(2 ** 12);
    expect(s.generation).toBe(4096);
    expect(s.population).toBe(ref.population);
    expect(s.bounds).toEqual(ref.bounds());
    expect(s.view).toMatchObject(fitView(ref.bounds()!, 800, 600));
  });

  it('sends every live cell as a stone when zoomed in', () => {
    const core = new DeepCore();
    const cells = patternCells('rpentomino');
    const s = core.handle({ id: 1, op: 'load', cells, view: { ...view, cellPx: 10 }, follow: true });
    expect(s.minSize).toBe(1);
    expect(s.squares.length / 4).toBe(cells.length);
    for (let i = 0; i < s.squares.length; i += 4) expect(s.squares[i + 2]).toBe(1);
  });

  it('coarsens instead of sending more than the budget', () => {
    const core = new DeepCore();
    // A dense 600 × 600 soup seen at one pixel per cell would be ~180k squares.
    const cells: [number, number][] = [];
    let r = 7;
    for (let y = 0; y < 600; y++) for (let x = 0; x < 600; x++) { r = (r * 1103515245 + 12345) >>> 0; if (r & 0x10000) cells.push([x, y]); }
    const s = core.handle({ id: 1, op: 'load', cells, view: { cx: 300, cy: 300, cellPx: 1, W: 700, H: 700 }, follow: false });
    expect(s.squares.length / 4).toBeLessThanOrEqual(MAX_SQUARES);
    expect(s.minSize).toBeGreaterThan(1);
    expect(s.truncated).toBe(false);
  });

  it('a view request reports without advancing', () => {
    const core = new DeepCore();
    core.handle({ id: 1, op: 'load', cells: patternCells('glider'), view, follow: true });
    const s = core.handle({ id: 2, op: 'view', view: { ...view, cx: 1e6 }, follow: false });
    expect(s.generation).toBe(0);
    expect(s.squares.length).toBe(0);
    expect(s.view.cx).toBe(1e6);
  });
});
