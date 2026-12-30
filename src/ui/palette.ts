/**
 * Go to anything: one search box for every view, chapter, arcade, recipe,
 * pattern and section of the maths, opened with Ctrl K (⌘K on a Mac), the
 * "/" key, or the search and "More" buttons in the top bar. With nothing
 * typed it is a launcher: every view as a card with a small board on it.
 *
 * Also the "?" sheet of keyboard shortcuts.
 */
import { CHAPTERS } from '../engine/game';
import type { Cell } from '../engine/life';
import { PATTERNS, patternCells } from '../engine/patterns';
import { RECIPES } from '../engine/synthesis';
import { emit } from './bus';
import { h } from './dom';
import { icon } from './icons';
import { drawThumb } from './thumb';

export interface ViewMeta { route: string; name: string; blurb: string; group: string; pattern: string; words?: string }

/** Every view, in launcher order, with the pattern drawn on its card. */
export const VIEWS: ViewMeta[] = [
  { route: 'sim', name: 'Board', blurb: 'Place stones and run them. Millions of cells, at any speed.', group: 'Explore', pattern: 'glider', words: 'simulator run draw' },
  { route: 'guide', name: 'Field guide', blurb: 'Every named pattern, measured as it runs.', group: 'Explore', pattern: 'pulsar', words: 'patterns catalogue' },
  { route: 'lineage', name: 'Lineage', blurb: 'Trace every stone back to the parents that made it.', group: 'Explore', pattern: 'rpentomino', words: 'family tree parents' },
  { route: 'ancestors', name: 'Ancestors', blurb: 'Run time backwards and find what came before.', group: 'Explore', pattern: 'beehive', words: 'predecessors garden of eden backwards' },
  { route: 'space', name: 'Spacetime', blurb: 'Stack the generations into a 3D sculpture.', group: 'Explore', pattern: 'lwss', words: '3d time' },
  { route: 'deep', name: 'Deep time', blurb: 'Jump a trillion generations ahead with Hashlife.', group: 'Explore', pattern: 'acorn', words: 'hashlife fast' },
  { route: 'play', name: 'Play', blurb: 'Nine chapters that teach the ideas, and an arcade.', group: 'Games', pattern: 'blinker', words: 'game learn campaign levels' },
  { route: 'puzzles', name: 'Puzzles', blurb: 'A daily puzzle and a shelf of harder ones.', group: 'Games', pattern: 'loaf', words: 'daily challenge' },
  { route: 'duel', name: 'Duel', blurb: 'Two colours fight for the board. Play a friend or the computer.', group: 'Games', pattern: 'toad', words: 'immigration two player versus' },
  { route: 'synth', name: 'Synthesis', blurb: 'Build objects by crashing gliders into each other.', group: 'Science', pattern: 'boat', words: 'gliders recipes collisions' },
  { route: 'basins', name: 'State space', blurb: 'Every state of a small world and where it flows.', group: 'Science', pattern: 'block', words: 'basins attractors phase' },
  { route: 'atlas', name: 'Rule atlas', blurb: 'All the other rules, and the edge of chaos.', group: 'Science', pattern: 'diehard', words: 'rules wolfram classes lambda' },
  { route: 'evolve', name: 'Evolution', blurb: 'Evolve a rule that can compute.', group: 'Science', pattern: 'piheptomino', words: 'genetic algorithm density' },
  { route: 'math', name: 'Math', blurb: 'Twenty sections, with live charts.', group: 'Science', pattern: 'beacon', words: 'mathematics theory proofs' },
  { route: 'fire', name: 'Fire planner', blurb: 'Plan firebreaks on real terrain with a published wildfire model.', group: 'Science', pattern: 'ship', words: 'wildfire forest fire firebreak risk map terrain wind slope evacuation' },
  { route: 'outbreak', name: 'Outbreak planner', blurb: 'Plan a vaccine campaign against a spreading disease.', group: 'Science', pattern: 'ship', words: 'epidemic disease vaccine vaccination ring smallpox herd immunity R0 isolation pandemic sir' },
  { route: 'apps', name: 'Applications', blurb: 'Traffic, forests, crystals and more, running live.', group: 'Science', pattern: 'ship', words: 'real world uses models' },
  { route: 'home', name: 'Home', blurb: 'The story of Life on a Go board.', group: 'Science', pattern: 'tub', words: 'start intro story' },
];

const MATH: [string, string][] = [
  ['rules', 'The rule as a formula'], ['neighbourhood', 'Neighbourhoods and convolution'], ['counting', 'Counting rules and states'], ['meanfield', 'Mean-field theory'],
  ['order', 'Order from chaos: entropy'], ['chaos', 'Sensitivity and damage spreading'], ['speed', 'The speed of light'], ['growth', 'Growth rates and guns'],
  ['phase', 'Phase space, basins and Gardens of Eden'], ['lineage', 'Why the lineage tree is well defined'], ['linear', 'A linear rule: the replicator'], ['computation', 'Universality and undecidability'],
  ['algorithms', 'Algorithms: from loops to Hashlife'], ['census', 'A census of random soups'], ['criticality', 'Criticality and the sandpile group'], ['edge', 'Rule space and the edge of chaos'],
  ['density', 'Evolving computation: density classification'], ['box', 'Every pattern in a 4 by 4 box'], ['backwards', 'Running time backwards'], ['synthesis', 'Building with gliders'],
];

interface Item { kind: string; title: string; sub: string; words: string; go: () => void; cells?: Cell[] }

const nav = (hash: string) => () => {
  const [route] = hash.split('/');
  if (location.hash.slice(1) === hash) { emit('navigate', { route }); return; }
  location.hash = hash;
};

function items(): Item[] {
  const out: Item[] = VIEWS.map((v) => ({ kind: 'View', title: v.name, sub: v.blurb, words: v.words ?? '', go: nav(v.route), cells: patternCells(v.pattern) }));
  out.push(
    { kind: 'Play', title: 'Arcade', sub: 'Questions against the clock, with a streak multiplier', words: 'quick fire timer score', go: nav('play/arcade') },
    { kind: 'Play', title: 'Badges', sub: 'Everything you have earned in Play', words: 'achievements trophies', go: nav('play/badges') },
    { kind: 'Play', title: "Today's puzzle", sub: 'The daily puzzle, the same for everyone', words: 'daily', go: nav('puzzles/daily') },
  );
  CHAPTERS.forEach((c, i) => out.push({ kind: 'Chapter', title: c.title, sub: `Chapter ${i + 1}: ${c.play}`, words: `${c.idea} play level`, go: nav(`play/${c.id}`) }));
  for (const r of RECIPES) out.push({ kind: 'Recipe', title: `Build a ${r.name.toLowerCase()}`, sub: `${r.gliders} gliders, in Synthesis`, words: `${r.name} glider synthesis recipe`, go: nav(`synth/${r.name.toLowerCase().replace(/\s+/g, '-')}`) });
  for (const p of PATTERNS) out.push({ kind: 'Pattern', title: p.name, sub: `${p.category}. ${p.description}`, words: p.id, go: nav(`guide/${p.id}`), cells: patternCells(p) });
  for (const p of PATTERNS) out.push({ kind: 'Run', title: `Run the ${p.name.toLowerCase()} on the board`, sub: 'Opens the board with it placed', words: `${p.id} simulator`, go: () => { emit('navigate', { route: 'sim' }); setTimeout(() => emit('sim:load', { cells: patternCells(p), name: p.name }), 60); } });
  MATH.forEach(([id, t], i) => out.push({ kind: 'Math', title: `${i + 1}. ${t}`, sub: 'A section of the maths', words: 'math', go: () => { nav('math')(); setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 120); } }));
  return out;
}

/** How well `q` matches an item: 0 is no match. Title starts beat word starts beat substrings beat letters in order. */
export function score(q: string, title: string, rest: string): number {
  const t = title.toLowerCase();
  if (!q) return 1;
  if (t.startsWith(q)) return 100 - Math.min(20, t.length - q.length) * 0.5;
  if (t.split(/[\s:,.-]+/).some((w) => w.startsWith(q))) return 80;
  if (t.includes(q)) return 60;
  if (rest.toLowerCase().includes(q)) return 30;
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i === q.length && q.length > 2 ? 15 : 0;
}

let dlg: HTMLDialogElement | null = null;

export function openPalette(initial = '') {
  if (dlg?.open) { dlg.querySelector('input')?.focus(); return; }
  const all = items();
  const input = h('input.pal-input', { type: 'search', placeholder: 'Search views, chapters, patterns, recipes, maths', 'aria-label': 'Search', autocomplete: 'off', spellcheck: 'false', role: 'combobox', 'aria-expanded': 'true', 'aria-autocomplete': 'list', 'aria-controls': 'pal-list' });
  const list = h('div#pal-list.pal-list', { role: 'listbox', 'aria-label': 'Results', tabindex: '-1' });
  let shown: Item[] = [];
  let sel = 0;
  const d = h('dialog.palette', { 'aria-label': 'Go to anything' },
    h('div.pal-head', {}, icon('search'), input, h('kbd.pal-esc', {}, 'Esc')),
    list,
    h('div.pal-foot', {}, h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), ' to move'), h('span', {}, h('kbd', {}, 'Enter'), ' to open'), h('button.pal-keys', { type: 'button', onclick: () => { d.close(); openShortcuts(); } }, icon('keys'), 'Keyboard shortcuts')));
  dlg = d;

  const choose = (it: Item) => { d.close(); it.go(); };
  const mark = () => {
    list.querySelectorAll<HTMLElement>('[role=option]').forEach((el, i) => {
      el.setAttribute('aria-selected', String(i === sel));
      if (i === sel) { el.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', el.id); }
    });
  };

  function render() {
    const q = input.value.trim().toLowerCase();
    sel = 0;
    list.setAttribute('role', 'listbox');
    if (!q) {
      // The launcher: every view as a card, in groups.
      shown = all.filter((i) => i.kind === 'View');
      const groups = [...new Set(VIEWS.map((v) => v.group))];
      let n = 0;
      list.replaceChildren(...groups.map((g) => h('section.pal-group', { role: 'group', 'aria-label': g }, h('h3', { 'aria-hidden': 'true' }, g), h('div.pal-cards', { role: 'presentation' }, ...VIEWS.filter((v) => v.group === g).map((v) => {
        const it = shown.find((x) => x.title === v.name)!;
        const cv = h('canvas.pal-thumb', { 'aria-hidden': 'true' });
        const el = h('div.pal-card', { role: 'option', id: `pal-${n}`, 'data-i': String(n++), onclick: () => choose(it), onmousemove: () => { sel = shown.indexOf(it); mark(); } },
          cv, h('span', {}, h('b', {}, v.name), h('small', {}, v.blurb)));
        requestAnimationFrame(() => drawThumb(cv, it.cells!, '--slate', '--board', 4));
        return el;
      })))));
      shown = VIEWS.map((v) => shown.find((x) => x.title === v.name)!);
      // Group order differs from VIEWS order only by grouping; keep the selection in screen order.
      const order = groups.flatMap((g) => VIEWS.filter((v) => v.group === g).map((v) => v.name));
      shown.sort((a, b) => order.indexOf(a.title) - order.indexOf(b.title));
      mark();
      return;
    }
    shown = all.map((it) => ({ it, s: score(q, it.title, `${it.sub} ${it.words} ${it.kind}`) }))
      .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 40).map((x) => x.it);
    if (!shown.length) { list.removeAttribute('role'); input.removeAttribute('aria-activedescendant'); list.replaceChildren(h('p.pal-empty', {}, `Nothing called "${input.value.trim()}". Try a pattern name like glider, or a word like gliders or chaos.`)); return; }
    list.replaceChildren(...shown.map((it, i) => {
      const row = h('div.pal-row', { role: 'option', id: `pal-${i}`, onclick: () => choose(it), onmousemove: () => { if (sel !== i) { sel = i; mark(); } } },
        h('span.pal-kind', {}, it.kind), h('span.pal-text', {}, h('b', {}, it.title), h('small', {}, it.sub)), icon('arrow'));
      return row;
    }));
    mark();
  }

  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    const cards = !input.value.trim();
    const cols = cards ? Math.max(1, Math.round(list.clientWidth / 240)) : 1;
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(shown.length - 1, sel + cols); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - cols); mark(); }
    else if (cards && e.key === 'ArrowRight' && input.selectionStart === input.value.length) { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); mark(); }
    else if (cards && e.key === 'ArrowLeft' && !input.value) { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); choose(shown[sel]); }
    // A search field clears itself on Escape; here Escape should close the window.
    else if (e.key === 'Escape') { e.preventDefault(); d.close(); }
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { d.remove(); if (dlg === d) dlg = null; });
  document.body.append(d);
  d.showModal();
  input.value = initial;
  render();
  input.focus();
}

const SHORTCUTS: [string, [string, string][]][] = [
  ['Everywhere', [['Ctrl K, ⌘K or /', 'Go to anything'], ['?', 'This list'], ['Esc', 'Close a window']]],
  ['Board', [['Space', 'Run or pause'], ['→ or N', 'One generation'], ['← or B', 'One generation back'], ['D, E, H', 'Draw, erase, move'], ['+ and −', 'Zoom'], ['0', 'Fit the pattern'], ['C', 'Clear'], ['R', 'Reset, or turn a stamp'], ['F', 'Flip a stamp'], ['L', 'Listen to the board'], ['Ctrl Z', 'Undo']]],
  ['Arcade', [['1 to 4', 'Answer'], ['Enter', 'Next question']]],
  ['Deep time', [['F', 'Follow the pattern']]],
];

export function openShortcuts() {
  const d = h('dialog.shortcuts', { 'aria-labelledby': 'keys-title' },
    h('div.keys-head', {}, h('h2#keys-title', {}, 'Keyboard shortcuts'), h('button.icon-btn', { type: 'button', 'aria-label': 'Close', onclick: () => d.close() }, icon('cross'))),
    h('div.keys-grid', {}, ...SHORTCUTS.map(([g, rows]) => h('section', {}, h('h3', {}, g), h('dl', {}, ...rows.map(([k, v]) => h('div', {}, h('dt', {}, ...k.split(/(, | or | and | to )/).map((p) => (/^(, | or | and | to )$/.test(p) ? h('span', {}, p) : h('kbd', {}, p)))), h('dd', {}, v))))))));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

/** Ctrl K, ⌘K, "/" and "?" from anywhere outside a text field. */
export function setupPalette() {
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    const typing = !!t.closest?.('input, textarea, select, [contenteditable=true]');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === '/') { e.preventDefault(); openPalette(); }
    else if (e.key === '?') { e.preventDefault(); openShortcuts(); }
  });
}
