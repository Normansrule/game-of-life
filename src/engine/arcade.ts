/**
 * Arcade: quick-fire questions about the rule, against the clock.
 *
 * Every question is generated from a seed and answered by running the
 * engine, so a run is repeatable (the same seed asks the same questions) and
 * every answer is checked by the rule itself, never by a table typed in by
 * hand. Four kinds of question, unlocked as the run gets harder:
 *
 *  - next:  which of four boards is the next generation?
 *  - cell:  will the marked point hold a stone next generation?
 *  - count: how many stones will there be next generation?
 *  - fate:  run it forever: does it die, settle, keep blinking or fly away?
 *
 * The wrong boards in a `next` question are the mistakes people make when
 * they learn the rule: forgetting that stones die, forgetting births,
 * running two generations, or one stone out.
 */
import { mulberry32 } from './census';
import { type Cell, evolveSparse } from './life';
import { findPeriod } from './objects';
import { patternCells, transform } from './patterns';

export type QKind = 'next' | 'cell' | 'count' | 'fate';

export interface Option {
  label: string;
  /** For a `next` question, the board this option shows. */
  cells?: Cell[];
}

export interface Question {
  kind: QKind;
  prompt: string;
  /** The board shown, on a w × h grid with (0, 0) at the top left. */
  board: Cell[];
  w: number;
  h: number;
  /** The point asked about, in a `cell` question. */
  mark?: Cell;
  options: Option[];
  answer: number;
  /** One sentence that says why the answer is right, shown after answering. */
  explain: string;
  /** Seconds allowed. */
  time: number;
}

export const FATES = ['Dies out', 'Settles still', 'Keeps blinking', 'Flies away'] as const;

const k = (x: number, y: number) => `${x},${y}`;
const setOf = (c: Cell[]) => new Set(c.map(([x, y]) => k(x, y)));
export const sameCells = (a: Cell[], b: Cell[]) => {
  if (a.length !== b.length) return false;
  const s = setOf(a);
  return b.every(([x, y]) => s.has(k(x, y)));
};
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

function neighbours(cells: Cell[], [x, y]: Cell): number {
  const s = setOf(cells);
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && s.has(k(x + dx, y + dy))) n++;
  return n;
}

/** Difficulty tier for the n-th question of a run (0-based): rises every four questions, up to 5. */
export const tier = (round: number) => Math.min(5, Math.floor(round / 4));

/** Seconds allowed for a question of a kind at a tier. Faster as the run goes on. */
export function timeFor(kind: QKind, t: number): number {
  const base = { next: 16, cell: 9, count: 14, fate: 16 }[kind];
  const floor = { next: 8, cell: 5, count: 7, fate: 9 }[kind];
  return Math.max(floor, Math.round(base - t * (base - floor) / 5));
}

type Rand = () => number;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.floor(r() * a.length)];
function shuffle<T>(r: Rand, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** A random clump of stones in a size × size square, offset by `pad` so the next generation still fits. */
function soup(r: Rand, size: number, density: number, pad = 1): Cell[] {
  const c: Cell[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (r() < density) c.push([x + pad, y + pad]);
  return c;
}

const inBox = (c: Cell[], w: number, h: number) => c.every(([x, y]) => x >= 0 && y >= 0 && x < w && y < h);

/** Board side for a tier: 6 × 6 at first (a 4 × 4 clump with a margin), up to 9 × 9. */
const sideFor = (t: number) => 6 + Math.min(3, Math.floor((t + 1) / 2));

function nextQuestion(r: Rand, t: number): Question | null {
  const side = sideFor(t);
  const start = soup(r, side - 2, 0.38 + 0.03 * Math.min(t, 3));
  if (start.length < 3) return null;
  const right = evolveSparse(start, 1);
  if (!right.length || !inBox(right, side, side)) return null;
  const s = setOf(start), nxt = setOf(right);
  // The classic slips: keep every old stone (no deaths), forget the births, run one generation too many, one stone out.
  const noDeaths = [...start, ...right.filter(([x, y]) => !s.has(k(x, y)))];
  const noBirths = right.filter(([x, y]) => s.has(k(x, y)));
  const two = evolveSparse(start, 2);
  const off = [...right];
  const all: Cell[] = [];
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) all.push([x, y]);
  const flip = pick(r, all.filter(([x, y]) => neighbours(start, [x, y]) >= 1 || nxt.has(k(x, y))));
  const i = off.findIndex(([x, y]) => x === flip[0] && y === flip[1]);
  if (i >= 0) off.splice(i, 1); else off.push(flip);
  const wrong: Cell[][] = [];
  for (const c of shuffle(r, [noDeaths, noBirths, two, off, start])) {
    if (wrong.length === 3) break;
    if (!c.length || !inBox(c, side, side) || sameCells(c, right) || wrong.some((w) => sameCells(w, c))) continue;
    wrong.push(c);
  }
  if (wrong.length < 3) return null;
  const options = shuffle(r, [right, ...wrong]);
  const answer = options.indexOf(right);
  const born = right.filter(([x, y]) => !s.has(k(x, y))).length;
  const died = start.filter(([x, y]) => !nxt.has(k(x, y))).length;
  return {
    kind: 'next', prompt: 'Which board comes next?', board: start, w: side, h: side,
    options: options.map((cells, j) => ({ label: `Board ${'ABCD'[j]}`, cells })), answer,
    explain: `${plural(born, 'stone')} ${born === 1 ? 'is' : 'are'} born and ${plural(died, 'stone')} ${died === 1 ? 'dies' : 'die'}: ${right.length} in all.`,
    time: timeFor('next', t),
  };
}

function cellQuestion(r: Rand, t: number): Question | null {
  const side = sideFor(t);
  const start = soup(r, side - 2, 0.36 + 0.03 * Math.min(t, 3));
  if (start.length < 3) return null;
  const s = setOf(start);
  // Ask about the points that need thought: two or three neighbours (and early on, the obvious ones too).
  const pts: Cell[] = [];
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const n = neighbours(start, [x, y]);
    if (n === 2 || n === 3 || (t < 2 && n > 0)) pts.push([x, y]);
  }
  if (!pts.length) return null;
  // Half the time ask about a point that will hold a stone, half the time one that won't, when both kinds exist.
  const holds = (p: Cell) => { const n = neighbours(start, p); return n === 3 || (s.has(k(...p)) && n === 2); };
  const yes = pts.filter(holds), no = pts.filter((p) => !holds(p));
  const mark = pick(r, yes.length && no.length ? (r() < 0.5 ? yes : no) : pts);
  const n = neighbours(start, mark);
  const alive = s.has(k(...mark));
  const lives = n === 3 || (alive && n === 2);
  const why = alive
    ? n === 2 || n === 3 ? `It has ${plural(n, 'neighbour')}, so the stone survives.` : `It has ${plural(n, 'neighbour')}: ${n < 2 ? 'too few' : 'too many'}, so the stone dies.`
    : n === 3 ? 'It has exactly 3 neighbours, so a stone is born.' : `It has ${plural(n, 'neighbour')}; a birth needs exactly 3.`;
  return {
    kind: 'cell', prompt: alive ? 'Does the ringed stone survive?' : 'Is a stone born on the ringed point?', board: start, w: side, h: side, mark,
    options: [{ label: alive ? 'Survives' : 'Born' }, { label: alive ? 'Dies' : 'Stays empty' }], answer: lives ? 0 : 1,
    explain: why, time: timeFor('cell', t),
  };
}

function countQuestion(r: Rand, t: number): Question | null {
  const side = sideFor(t);
  const start = soup(r, side - 2, 0.4);
  if (start.length < 3) return null;
  const right = evolveSparse(start, 1);
  if (!inBox(right, side, side)) return null;
  const n = right.length;
  // Four numbers in a row with the answer at a random place among them, so its position gives nothing away.
  const below = Math.min(n, Math.floor(r() * 4));
  const options = [0, 1, 2, 3].map((i) => n - below + i);
  return {
    kind: 'count', prompt: 'How many stones next generation?', board: start, w: side, h: side,
    options: options.map((v) => ({ label: String(v) })), answer: options.indexOf(n),
    explain: `${start.length} now; next generation there are ${n}.`, time: timeFor('count', t),
  };
}

export interface Fate { fate: (typeof FATES)[number]; after: number }

/** Where a small pattern ends up on an unbounded board, if it ends as one simple thing within `limit` generations. */
export function fateOf(cells: Cell[], limit = 160): Fate | null {
  let cur = cells;
  for (let g = 0; g <= limit; g++) {
    if (!cur.length) return { fate: 'Dies out', after: g };
    const p = findPeriod(cur, 15);
    if (p) {
      if (p.dx || p.dy) return { fate: 'Flies away', after: g };
      return { fate: p.period === 1 ? 'Settles still' : 'Keeps blinking', after: g };
    }
    // Mixed endings (a glider leaving debris behind) don't have one answer, so they aren't asked.
    if (cur.length > 60) return null;
    cur = evolveSparse(cur, 1);
  }
  return null;
}

const SHIPS = ['glider', 'lwss', 'mwss'];

function fateQuestion(r: Rand, t: number): Question | null {
  const side = sideFor(t) + 1;
  let start: Cell[];
  if (r() < 0.22) {
    // A spaceship, turned and flipped at random, so that "flies away" comes up often enough to learn.
    const c = transform(patternCells(pick(r, SHIPS)), Math.floor(r() * 4), r() < 0.5);
    const x0 = Math.min(...c.map((p) => p[0])), y0 = Math.min(...c.map((p) => p[1]));
    const w = Math.max(...c.map((p) => p[0])) - x0 + 1, hh = Math.max(...c.map((p) => p[1])) - y0 + 1;
    const ox = Math.floor((side - w) / 2), oy = Math.floor((side - hh) / 2);
    start = c.map(([x, y]) => [x - x0 + ox, y - y0 + oy] as Cell);
  } else start = soup(r, Math.min(5, side - 2), 0.42, 1);
  if (start.length < 3 || !inBox(start, side, side)) return null;
  const f = fateOf(start);
  if (!f || f.after > 40 + 20 * t) return null;
  const text = {
    'Dies out': `It is gone after ${plural(f.after, 'generation')}.`,
    'Settles still': `After ${plural(f.after, 'generation')} nothing changes any more.`,
    'Keeps blinking': `After ${plural(f.after, 'generation')} it repeats for ever.`,
    'Flies away': 'It is a spaceship: it rebuilds itself one step along, for ever.',
  }[f.fate];
  return {
    kind: 'fate', prompt: 'Run it for ever. What happens?', board: start, w: side, h: side,
    options: FATES.map((label) => ({ label })), answer: FATES.indexOf(f.fate), explain: text, time: timeFor('fate', t),
  };
}

const MAKERS: Record<QKind, (r: Rand, t: number) => Question | null> = { next: nextQuestion, cell: cellQuestion, count: countQuestion, fate: fateQuestion };

/** Which kinds a tier can ask, with weights. */
function kindsFor(t: number): [QKind, number][] {
  if (t === 0) return [['cell', 3], ['next', 2]];
  if (t === 1) return [['cell', 2], ['next', 3], ['count', 2]];
  return [['cell', 2], ['next', 3], ['count', 2], ['fate', 2]];
}

/** The question for round `round` of the run started with `seed`. Always the same for the same pair. */
export function makeQuestion(seed: number, round: number): Question {
  const r = mulberry32((Math.imul(seed >>> 0, 2654435761) ^ Math.imul(round + 1, 40503) ^ 0x9e3779b9) >>> 0);
  const t = tier(round);
  const kinds = kindsFor(t);
  const total = kinds.reduce((s, [, w]) => s + w, 0);
  for (let attempt = 0; attempt < 200; attempt++) {
    let x = r() * total, kind: QKind = kinds[0][0];
    for (const [kk, w] of kinds) { if ((x -= w) < 0) { kind = kk; break; } }
    const q = MAKERS[kind](r, t);
    if (q) return q;
  }
  // Practically unreachable; a still block is always a fair question.
  return { kind: 'cell', prompt: 'Does the ringed stone survive?', board: [[2, 2], [3, 2], [2, 3], [3, 3]], w: 6, h: 6, mark: [2, 2], options: [{ label: 'Survives' }, { label: 'Dies' }], answer: 0, explain: 'It has 3 neighbours, so the stone survives.', time: 9 };
}

// ---------- scoring ----------

export const LIVES = 3;

export interface RunState {
  round: number;
  score: number;
  lives: number;
  streak: number;
  best: number;
  right: number;
  wrong: number;
  over: boolean;
}

export const newRun = (): RunState => ({ round: 0, score: 0, lives: LIVES, streak: 0, best: 0, right: 0, wrong: 0, over: false });

/** The multiplier for a streak: ×1, then one more for every three right in a row, up to ×5. */
export const multiplier = (streak: number) => Math.min(5, 1 + Math.floor(streak / 3));

/** Points for a right answer: 100 × the multiplier the streak has reached, plus up to 50 for speed. */
export function pointsFor(streakBefore: number, timeLeft: number, time: number): number {
  const speed = Math.round(50 * Math.max(0, Math.min(1, timeLeft / time)));
  return 100 * multiplier(streakBefore + 1) + speed;
}

/** The state after answering (or running out of time, which counts as wrong). */
export function answer(s: RunState, correct: boolean, timeLeft: number, time: number): { state: RunState; points: number } {
  if (s.over) return { state: s, points: 0 };
  if (correct) {
    const points = pointsFor(s.streak, timeLeft, time);
    const streak = s.streak + 1;
    return { state: { ...s, round: s.round + 1, score: s.score + points, streak, best: Math.max(s.best, streak), right: s.right + 1 }, points };
  }
  const lives = s.lives - 1;
  return { state: { ...s, round: s.round + 1, lives, streak: 0, wrong: s.wrong + 1, over: lives <= 0 }, points: 0 };
}

/** A line to paste anywhere: score, answers and streak, with a row of stones for right and wrong. */
export function shareLine(s: RunState, marks: boolean[]): string {
  const row = marks.slice(0, 30).map((m) => (m ? '⚫' : '⚪')).join('');
  return `Life Tree arcade: ${s.score.toLocaleString('en-GB')} points, ${s.right} right, best streak ${s.best}\n${row}`;
}

/** The seed of the day's shared run: everyone who plays on the same date gets the same questions. */
export function dailySeed(date: string): number {
  let x = 2166136261;
  for (const c of `life-tree arcade ${date}`) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return x >>> 0;
}
