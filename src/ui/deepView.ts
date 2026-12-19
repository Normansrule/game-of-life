import katex from 'katex';
import type { Cell } from '../engine/life';
import { DeepCore, type DeepRequest, type DeepSnapshot } from '../engine/deepCore';
import { readPattern } from '../engine/rle';
import { getPattern, patternCells } from '../engine/patterns';
import { drawChart } from './chart';
import { fitCanvas, fmt, h, onFileDrop, select, slider, toast } from './dom';
import { icon } from './icons';
import { on } from './bus';
import { alpha, onTheme, tok } from './theme';
import { CellPainter, drawBoardLines } from './thumb';
import { paintBoard } from './surface';

/** A request without the fields every request carries. */
type Body = DeepRequest extends infer R ? (R extends DeepRequest ? Omit<R, 'id' | 'view' | 'follow'> : never) : never;

const SEEDS = ['gosper', 'simkin', 'switchengine', 'line', 'acorn', 'rabbits', 'rpentomino', 'copperhead', 'glider'];

function genText(g: number): string {
  const p = Math.log2(g);
  const pow = g > 0 && Number.isInteger(p) && p >= 10 ? ` = 2^${p}` : '';
  if (g >= 1e15) return `${g.toExponential(3)}${pow}`;
  return `${fmt(g)}${pow}`;
}

export function createDeepView(root: HTMLElement) {
  let snap: DeepSnapshot | null = null;
  /** The Macrocell file the universe came from, so Reset can reload it. */
  let mcText: string | null = null;
  let pendingMc: string | null = null;
  let pendingShow: (() => void) | null = null;
  let seed = 'gosper';
  let seedCells: Cell[] = patternCells(seed);
  let active = false;
  let dirty = true;
  let follow = true;
  let playing = false;
  let stepExp = 6;
  const history: { g: number; p: number }[] = [];
  const view = { cx: 0, cy: 0, cellPx: 6 };

  // The universe lives in a worker; this side keeps the latest snapshot of
  // what is on screen and asks for a new one after every step, pan or zoom.
  let worker: Worker | null = null;
  let local: DeepCore | null = null;
  let nextId = 1;
  /** Replies with an id below this belong to a universe that was reset. */
  let epoch = 1;
  let busy = false;
  let busySince = 0;
  let wantView = false;
  function startWorker() {
    try {
      worker = new Worker(new URL('./deepWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<DeepSnapshot>) => receive(e.data);
      worker.onerror = () => { worker?.terminate(); worker = null; local = new DeepCore(); busy = false; reset(); };
    } catch {
      local = new DeepCore();
    }
  }
  function post(req: DeepRequest) {
    busy = true;
    busySince = performance.now();
    if (worker) worker.postMessage(req);
    else setTimeout(() => receive((local ??= new DeepCore()).handle(req)), 0);
  }
  function request(body: Body) {
    fitCanvas(canvas);
    const v = { ...view, W: canvas.clientWidth || 800, H: canvas.clientHeight || 600 };
    post({ ...body, id: nextId++, view: v, follow } as DeepRequest);
  }
  /** Ask for fresh squares after a pan or zoom, once the engine is free. */
  function refresh() {
    if (busy) wantView = true;
    else request({ op: 'view' });
  }
  function receive(s: DeepSnapshot) {
    if (s.id < epoch) return;
    busy = false;
    snap = s;
    if (s.error) toast(s.error);
    if (s.op === 'save' && s.text) download(s.text);
    if (s.op === 'macrocell' && !s.error) { history.length = 0; mcText = pendingMc ?? mcText; pendingShow?.(); }
    pendingMc = null;
    pendingShow = null;
    if (follow) Object.assign(view, { cx: s.view.cx, cy: s.view.cy, cellPx: s.view.cellPx });
    if (s.op !== 'view' && s.op !== 'save' && !s.error) {
      history.push({ g: s.generation, p: s.population });
      if (history.length > 400) history.splice(1, 1);
    }
    updateStats();
    if (wantView) { wantView = false; request({ op: 'view' }); }
  }
  function download(text: string) {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: `life-tree-gen-${gen()}.mc` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(`Saved ${fmt(Math.round(text.length / 1024))} KB as a Macrocell file`);
  }
  /** Open a pattern file: Macrocell goes straight into the quadtree, RLE and plaintext become cells. */
  async function openFile(file: File) {
    const text = await file.text();
    openText(text, file.name);
  }
  function openText(text: string, name: string) {
    if (busy && worker) { worker.terminate(); startWorker(); busy = false; }
    epoch = nextId;
    playing = false;
    playBtn.textContent = 'Play';
    follow = true;
    const showFile = () => { fileOpt.textContent = `From a file: ${name}`; patternSel.value = 'file'; };
    if (/^\[M2\]/.test(text)) {
      pendingMc = text;
      pendingShow = showFile;
      request({ op: 'macrocell', text });
      return;
    }
    try {
      const cells = readPattern(text);
      if (!cells.length) return toast('No live cells in that file');
      seedCells = cells;
      mcText = null;
      showFile();
      reset();
    } catch (e) {
      toast((e as Error).message);
    }
  }
  /** Generation of the latest snapshot. */
  const gen = () => snap?.generation ?? 0;
  function whenFree(fn: () => void) {
    if (busy) toast('Still working on the last jump');
    else fn();
  }

  const canvas = h('canvas.deep-canvas');
  const statEls = { gen: h('b'), pop: h('b'), size: h('b'), level: h('b'), nodes: h('b'), hit: h('b'), ms: h('b') };
  const chart = h('canvas.chart.tall');
  const playBtn = h('button.primary', { onclick: () => { playing = !playing; playBtn.textContent = playing ? 'Pause' : 'Play'; } }, 'Play');
  const jumpSel = select(
    [10, 16, 20, 24, 30, 40, 50].map((n) => ({ value: String(n), label: `Jump to 2^${n}` })),
    '20',
    () => {},
  );
  jumpSel.setAttribute('aria-label', 'Jump size');
  const stepCtl = slider('Step size while playing', 0, 30, 1, stepExp, (v) => (stepExp = v), (v) => `2^${v} = ${fmt(2 ** v)} gens`);

  const patternSel = select(
    [...SEEDS.map((id) => ({ value: id, label: getPattern(id)!.name })), { value: 'custom', label: 'From the simulator' }],
    seed,
    (v) => {
      if (v === 'custom' || v === 'file') return;
      seed = v;
      seedCells = patternCells(v);
      mcText = null;
      reset();
    },
  );
  patternSel.setAttribute('aria-label', 'Starting pattern');
  const fileOpt = h('option', { value: 'file', hidden: true }, 'From a file');
  patternSel.append(fileOpt);
  const fileInput = h('input', { type: 'file', accept: '.mc,.rle,.cells,.txt,.lif', hidden: true, onchange: () => { const f = fileInput.files?.[0]; if (f) void openFile(f); fileInput.value = ''; } }) as HTMLInputElement;
  const controls = h(
    'div.controls',
    {},
    h('label', {}, 'Pattern ', patternSel),
    h('button', { onclick: () => run(1) }, '+1'),
    h('button', { onclick: () => run(Math.max(1, gen())) }, 'Double generation'),
    jumpSel,
    h('button', { onclick: () => { const t = 2 ** +jumpSel.value; if (t > gen()) run(t - gen()); else toast('Already past that generation'); } }, 'Go'),
    playBtn,
    h('button', { onclick: reset }, 'Reset'),
    h('button', { onclick: () => fileInput.click(), title: 'Macrocell (.mc), RLE or plaintext. You can also drop a file on the board.' }, icon('upload'), 'Open file'),
    h('button', { onclick: () => whenFree(() => request({ op: 'save' })), title: 'Save the whole universe as a Macrocell file, which Golly can open' }, icon('download'), 'Save .mc'),
    fileInput,
  );

  const info = h('div.prose.small', {
    html:
      `<p>Hashlife stores the universe as a quadtree in which identical squares are shared, and remembers the future of every square it has seen. ` +
      `A node of size ${katex.renderToString('2^k')} can be advanced ${katex.renderToString('2^{k-2}')} generations by combining nine overlapping sub-results, so regular patterns can be pushed exponentially far in time.</p>` +
      `<p>On the log–log chart a power law ${katex.renderToString('P \\propto t^{a}')} is a straight line of slope ${katex.renderToString('a')}: guns and switch engines grow linearly (${katex.renderToString('a = 1')}), methuselahs flatten out.</p>`,
  });

  root.append(
    h(
      'div.lineage',
      {},
      h('div.lineage-main', {}, controls, h('div.tree-wrap', {}, canvas, h('div.tree-help', {}, 'Scroll to zoom · drag to pan · F toggles follow · drop a .mc or .rle file here'))),
      h(
        'div.side',
        {},
        h('section.panel', {}, h('h2', {}, 'Deep time'), h('div.stats.two', {},
          stat('Generation', statEls.gen), stat('Population', statEls.pop), stat('Extent', statEls.size),
          stat('Tree level', statEls.level), stat('Unique nodes', statEls.nodes), stat('Cache hit rate', statEls.hit), stat('Last jump', statEls.ms)), stepCtl.el),
        h('section.panel', {}, h('h2', {}, 'Population vs generation (log–log)'), chart),
        h('section.panel', {}, h('h2', {}, 'How it works'), info),
      ),
    ),
  );

  function stat(label: string, el: HTMLElement) {
    return h('div.stat', {}, h('span', {}, label), el);
  }

  function reset() {
    if (!worker && !local) startWorker();
    // A reset during a long jump abandons it: the worker is replaced.
    if (busy && worker) { worker.terminate(); startWorker(); }
    epoch = nextId;
    busy = false;
    wantView = false;
    history.length = 0;
    playing = false;
    playBtn.textContent = 'Play';
    follow = true;
    if (mcText) request({ op: 'macrocell', text: mcText });
    else request({ op: 'load', cells: seedCells });
  }

  function run(gens: number) {
    whenFree(() => request({ op: 'advance', gens }));
  }

  function fitView() {
    follow = true;
    refresh();
  }

  function updateStats() {
    if (!snap) return;
    const b = snap.bounds;
    statEls.gen.textContent = genText(snap.generation);
    statEls.pop.textContent = fmt(snap.population);
    statEls.size.textContent = b ? `${fmt(b.x1 - b.x0 + 1)} × ${fmt(b.y1 - b.y0 + 1)}` : '—';
    statEls.level.textContent = `${snap.level} (${fmt(2 ** snap.level)}²)`;
    statEls.nodes.textContent = fmt(snap.nodes);
    const t = snap.hits + snap.misses;
    statEls.hit.textContent = t ? `${((snap.hits / t) * 100).toFixed(1)}%` : '—';
    statEls.ms.textContent = `${snap.ms.toFixed(1)} ms`;
    const pts = history.filter((p) => p.g > 0 && p.p > 0);
    const xs = pts.map((p) => Math.log10(p.g));
    const ys = pts.map((p) => Math.log10(p.p));
    const series = [{ values: ys, xs, color: '--ink', label: 'log₁₀ population', dots: true, width: 1.5 }];
    if (pts.length > 1) {
      const x0 = xs[0], y0 = ys[0];
      const xe = xs[xs.length - 1];
      series.push({ values: [y0, y0 + (xe - x0)], xs: [x0, xe], color: '--data-ochre', label: 'slope 1', dots: false, width: 1 });
      series.push({ values: [y0, y0 + 2 * (xe - x0)], xs: [x0, xe], color: '--data-shu', label: 'slope 2', dots: false, width: 1 });
    }
    drawChart(chart, series.map((s) => (s.label === 'log₁₀ population' ? s : { ...s, dash: [4, 3] })), { legend: true, xLabel: 'log₁₀ generation', yMax: Math.max(...ys, 1) + 0.5 });
    dirty = true;
  }

  function draw() {
    fitCanvas(canvas);
    const ctx = canvas.getContext('2d')!;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    const W = canvas.clientWidth, H = canvas.clientHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBoard(ctx, 0, 0, W, H);
    const px = view.cellPx;
    const vx0 = view.cx - W / 2 / px, vy0 = view.cy - H / 2 / px;
    drawBoardLines(ctx, W, H, px, -vx0 * px, -vy0 * px);
    // Single cells are stones (or flat slate squares when small); squares that
    // stand for many cells are slate, darker the more of them are alive.
    // The squares are in board coordinates, so a pan or zoom redraws the last
    // snapshot at once while the worker prepares a sharper one.
    const stones = new CellPainter(px);
    const q = snap?.squares ?? new Float64Array();
    for (let i = 0; i < q.length; i += 4) {
      const x = q[i], y = q[i + 1], s = q[i + 2], d = q[i + 3];
      const sx = (x - vx0) * px, sy = (y - vy0) * px;
      if (sx > W || sy > H || sx + s * px < 0 || sy + s * px < 0) continue;
      if (s === 1) { stones.add(sx, sy); continue; }
      const size = Math.max(1, s * px);
      ctx.fillStyle = alpha('--slate', Math.min(1, 0.55 + Math.sqrt(d) * 1.6));
      ctx.fillRect(sx, sy, size, size);
    }
    stones.fill(ctx);
    if (busy && performance.now() - busySince > 400) {
      ctx.fillStyle = tok('--ink');
      ctx.font = `600 13px ${tok('--ui')}`;
      ctx.fillText('Computing…', 12, 22);
    }
    ctx.fillStyle = tok('--ink-2');
    ctx.font = `12px ${tok('--ui')}`;
    ctx.fillText(`1 px = ${px >= 1 ? '1 cell' : `${fmt(Math.round(1 / px))} cells`}`, 12, H - 12);
  }

  // Interaction
  let drag: { x: number; y: number; cx: number; cy: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.offsetX, y: e.offsetY, cx: view.cx, cy: view.cy };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    view.cx = drag.cx - (e.offsetX - drag.x) / view.cellPx;
    view.cy = drag.cy - (e.offsetY - drag.y) / view.cellPx;
    follow = false;
    dirty = true;
    refresh();
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const wx = view.cx + (e.offsetX - W / 2) / view.cellPx;
    const wy = view.cy + (e.offsetY - H / 2) / view.cellPx;
    view.cellPx = Math.min(40, Math.max(1e-12, view.cellPx * Math.exp(-e.deltaY * 0.0015)));
    view.cx = wx - (e.offsetX - W / 2) / view.cellPx;
    view.cy = wy - (e.offsetY - H / 2) / view.cellPx;
    follow = false;
    dirty = true;
    refresh();
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (active && e.key.toLowerCase() === 'f' && !(e.target instanceof HTMLInputElement)) {
      follow = !follow;
      if (follow) fitView();
      toast(follow ? 'Following the pattern' : 'Follow off');
    }
  });
  window.addEventListener('resize', () => { dirty = true; if (active) refresh(); });
  onTheme(() => { updateStats(); dirty = true; });

  onFileDrop(canvas, (f) => void openFile(f));
  on('deep:file', ({ text, name }) => {
    if (!worker && !local) startWorker();
    openText(text, name);
  });

  on('deep:load', ({ cells }) => {
    seedCells = cells;
    mcText = null;
    patternSel.value = 'custom';
    reset();
  });

  let lastStep = 0;
  function frame(now: number) {
    requestAnimationFrame(frame);
    if (!active) return;
    if (playing && !busy && now - lastStep > 50) {
      lastStep = now;
      request({ op: 'advance', gens: 2 ** stepExp });
    }
    if (busy && now - busySince > 400) dirty = true;
    if (dirty) {
      dirty = false;
      draw();
    }
  }
  requestAnimationFrame(frame);

  return {
    activate() {
      active = true;
      if (!snap && !busy) reset();
      else requestAnimationFrame(() => refresh());
    },
    deactivate() {
      active = false;
    },
  };
}
