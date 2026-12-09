import { describe, expect, it } from 'vitest';
import { Hashlife } from '../src/engine/hashlife';
import { parseMacrocell, toMacrocell } from '../src/engine/macrocell';
import { DeepCore } from '../src/engine/deepCore';
import { patternCells } from '../src/engine/patterns';
import { lifeWikiUrl, readPattern, readPatternText } from '../src/engine/rle';

const sortCells = (c: [number, number][]) => [...c].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const view = { cx: 0, cy: 0, cellPx: 4, W: 800, H: 600 };

describe('Macrocell', () => {
  it('reads the glider Golly writes', () => {
    // A glider as Golly saves it: one 8×8 leaf in the south-east of a 16×16 node.
    const text = '[M2] (golly 4.2)\n#R B3/S23\n.*$..*$***$\n4 0 0 0 1\n';
    const life = new Hashlife();
    const mc = parseMacrocell(text, life);
    life.root = mc.root;
    expect(life.population).toBe(5);
    expect(mc.rule).toBe('B3/S23');
    const c = sortCells(life.cells() as [number, number][]);
    // Translate to the top-left corner and compare with the glider shape.
    const x0 = Math.min(...c.map((p) => p[0])), y0 = Math.min(...c.map((p) => p[1]));
    expect(c.map(([x, y]) => [x - x0, y - y0])).toEqual(sortCells([[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]));
  });

  it('round-trips a universe, sharing repeated squares', () => {
    const a = new Hashlife();
    a.load(patternCells('gosper'));
    a.advance(1000);
    const text = toMacrocell(a);
    const b = new Hashlife();
    const mc = parseMacrocell(text, b);
    b.root = mc.root;
    b.generation = mc.generation;
    expect(mc.generation).toBe(1000);
    expect(b.population).toBe(a.population);
    expect(sortCells(b.cells() as [number, number][])).toEqual(sortCells(a.cells() as [number, number][]));
    // Gliders repeat, so the file has far fewer leaves than live cells.
    expect(text.split('\n').filter((l) => /^[.*$]/.test(l)).length).toBeLessThan(a.population / 3);
  });

  it('accepts level-1 nodes with plain states', () => {
    const life = new Hashlife();
    const mc = parseMacrocell('[M2]\n1 1 1 1 1\n2 1 0 0 1\n', life);
    expect(mc.root.k).toBe(2);
    expect(mc.root.pop).toBe(8);
  });

  it('says what is wrong with a bad file', () => {
    const life = new Hashlife();
    expect(() => parseMacrocell('x = 3, y = 3', life)).toThrow(/\[M2\]/);
    expect(() => parseMacrocell('[M2]\n4 1 0 0 0\n', life)).toThrow(/node 1/);
    expect(() => parseMacrocell('[M2]\nhello\n', life)).toThrow(/not a Macrocell node/);
  });

  it('opens in Deep time, keeps the old universe on error, and saves', () => {
    const core = new DeepCore();
    core.handle({ id: 1, op: 'load', cells: patternCells('rpentomino'), view, follow: true });
    const bad = core.handle({ id: 2, op: 'macrocell', text: '[M2]\n9 9 9 9 9\n', view, follow: true });
    expect(bad.error).toMatch(/node 9/);
    expect(bad.population).toBe(5);
    const saved = core.handle({ id: 3, op: 'save', view, follow: true }).text!;
    const s = core.handle({ id: 4, op: 'macrocell', text: saved, view, follow: true });
    expect(s.error).toBeUndefined();
    expect(s.population).toBe(5);
    const after = core.handle({ id: 5, op: 'advance', gens: 1103, view, follow: true });
    expect(after.population).toBe(116); // the R-pentomino settles at generation 1103
  });
});

describe('Reading patterns', () => {
  it('tells RLE from plaintext', () => {
    expect(readPattern('x = 3, y = 1\n3o!').length).toBe(3);
    expect(readPattern('!Name: blinker\nOOO').length).toBe(3);
    expect(readPatternText('#N Blinker\nx = 3, y = 1, rule = B3/S23\n3o!')).toMatchObject({ name: 'Blinker', rule: 'B3/S23' });
  });

  it('builds LifeWiki file names the way the collection does', () => {
    expect(lifeWikiUrl('Sir Robin')).toBe('https://conwaylife.com/patterns/sirrobin.rle');
    expect(lifeWikiUrl('Gosper glider gun')).toBe('https://conwaylife.com/patterns/gosperglidergun.rle');
    expect(lifeWikiUrl(' 119P4H1V0 ')).toBe('https://conwaylife.com/patterns/119p4h1v0.rle');
  });
});
