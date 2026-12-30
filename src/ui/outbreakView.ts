/**
 * Outbreak planner: a spatial epidemic on a map of towns, and what to do with
 * a limited supply of vaccine. Set the disease (R0, how long people stay
 * infectious, how much they travel), choose a response (vaccinate at random,
 * vaccinate a ring around each case once found, or vaccinate the people you
 * paint), isolate cases or not, and watch one outbreak or compare every
 * strategy over a hundred outbreaks with the same random numbers.
 */
import {
  Health, Outbreak, type OutbreakScenario, type Response, type Strategy, Tally, countPeople,
  generatePopulation, herdThreshold, outbreakFromJSON, outbreakToJSON, runOutbreak, transmission,
} from '../engine/outbreak';
import { mulberry32 } from '../engine/census';
import { h, onFileDrop, select, slider, toggle } from './dom';
import { drawChart } from './chart';
import { icon } from './icons';
import { onTheme, rgb } from './theme';
import { type RGB, mix } from './demos';

const W = 120, H = 80, SCALE = 5;
const STORE = 'life-tree:outbreak:v1';
const RUNS = 100;
const BIG = 0.1;

type Tool = 'vaccinate' | 'unvaccinate' | 'people' | 'empty' | 'case';
const TOOLS: { id: Tool; label: string; hint: string }[] = [
  { id: 'vaccinate', label: 'Vaccinate', hint: 'Choose people to vaccinate: your own plan' },
  { id: 'unvaccinate', label: 'Undo vaccine', hint: 'Take people out of your plan' },
  { id: 'people', label: 'People', hint: 'Add people: paint a town or a road of houses' },
  { id: 'empty', label: 'Empty', hint: 'Remove people: fields, parks, rivers' },
  { id: 'case', label: 'First case', hint: 'Mark or unmark where the first case appears' },
];
const STRATEGIES: { id: Strategy; label: string; short: string }[] = [
  { id: 'none', label: 'Do nothing', short: 'Nothing' },
  { id: 'random', label: 'Vaccinate at random first', short: 'Random' },
  { id: 'ring', label: 'Vaccinate a ring round each case', short: 'Ring' },
  { id: 'mine', label: 'Vaccinate the people I chose', short: 'My plan' },
];
const COLOURS: Record<Strategy, string> = { none: '--slate', random: '--data-ochre', ring: '--data-pine', mine: '--data-indigo' };

function defaultScenario(seed: number): OutbreakScenario {
  const pop = generatePopulation(W, H, mulberry32(seed));
  // The first case in the biggest town.
  let first = 0, best = -1;
  for (let y = 4; y < H - 4; y += 2) for (let x = 4; x < W - 4; x += 2) {
    let c = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) c += pop.people[(y + dy) * W + x + dx];
    if (c > best && pop.people[y * W + x]) { best = c; first = y * W + x; }
  }
  const n = countPeople(pop);
  return {
    pop,
    disease: { r0: 2.5, days: 5, travel: 0.02 },
    response: { strategy: 'ring', doses: Math.round(n * 0.1), radius: 2, delay: 2, isolate: false, painted: new Uint8Array(W * H) },
    firstCases: [first],
  };
}

function load(): OutbreakScenario | null {
  try {
    const t = localStorage.getItem(STORE);
    const s = t ? outbreakFromJSON(t) : null;
    return s && s.pop.w === W && s.pop.h === H ? s : null;
  } catch { return null; }
}

export function createOutbreakView(root: HTMLElement) {
  let sc: OutbreakScenario = load() ?? defaultScenario(11);
  let tool: Tool = 'vaccinate';
  let brush = 2;
  let live: Outbreak | null = null;
  let running = false;
  let batch: { tallies: Tally[]; strategies: Strategy[]; done: number; seeds: number } | null = null;
  let cursor = { x: W >> 1, y: H >> 1, shown: false };
  let active = false;
  let raf = 0;
  let saveTimer = 0;
  let frame = 0;
  const people = () => countPeople(sc.pop);
  const save = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(() => { try { localStorage.setItem(STORE, outbreakToJSON(sc)); } catch { /* the scenario lasts for this visit */ } }, 400); };

  // ---------------------------------------------------------------- Drawing
  const canvas = h('canvas.fire-map.outbreak-map', { width: W * SCALE, height: H * SCALE, tabindex: '0', role: 'application', 'aria-label': 'Map of people. Arrow keys move the cursor, Space applies the chosen tool.', 'aria-describedby': 'outbreak-status' });
  const ctx = canvas.getContext('2d')!;
  const base = document.createElement('canvas');
  base.width = W; base.height = H;
  const bctx = base.getContext('2d')!;
  const img = bctx.createImageData(W, H);
  const curveCanvas = h('canvas.outbreak-curve', { 'aria-label': 'Number ill each day' });

  let pal = makePalette();
  function makePalette() {
    const ground = mix(rgb('--board'), [255, 255, 255], 0.45);
    const ill = rgb('--data-shu');
    return {
      ground, well: mix(rgb('--slate'), ground, 0.15), ill,
      recovered: mix(ill, ground, 0.68), vaccinated: rgb('--data-indigo'), planned: mix(rgb('--data-indigo'), ground, 0.45),
    };
  }
  onTheme(() => { pal = makePalette(); paintLegend(); draw(); drawCurve(); });

  function draw() {
    const d = img.data;
    const p = sc.pop.people, painted = sc.response.painted;
    for (let i = 0; i < W * H; i++) {
      let c: RGB = pal.ground;
      if (p[i]) {
        if (live) {
          const s = live.state[i];
          c = s === Health.Infectious ? pal.ill : s === Health.Recovered ? pal.recovered : s === Health.Vaccinated ? pal.vaccinated : pal.well;
        } else c = painted[i] && sc.response.strategy === 'mine' ? pal.vaccinated : painted[i] ? pal.planned : pal.well;
      }
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    bctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(base, 0, 0, W * SCALE, H * SCALE);
    ctx.lineWidth = 2;
    for (const i of sc.firstCases) {
      const x = (i % W) * SCALE + SCALE / 2, y = ((i / W) | 0) * SCALE + SCALE / 2;
      ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgb(${pal.ill.join(',')})`; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.stroke();
    }
    if (cursor.shown) {
      ctx.strokeStyle = `rgb(${pal.ill.join(',')})`;
      const r = (tool === 'case' ? 0 : brush - 1) * SCALE;
      ctx.strokeRect(cursor.x * SCALE - r - 1, cursor.y * SCALE - r - 1, SCALE + 2 * r + 2, SCALE + 2 * r + 2);
    }
  }

  function drawCurve() {
    if (!live) { drawChart(curveCanvas, [], { xLabel: 'day', yLabel: 'ill', yMin: 0, xMin: 0, xMax: 60, yMax: 10 }); return; }
    drawChart(curveCanvas, [{ values: live.curve, color: '--data-shu', fill: true, label: 'ill' }], { xLabel: 'day', yLabel: 'ill', yMin: 0, xMin: 0, xMax: Math.max(60, live.day) });
  }

  // ---------------------------------------------------------------- Editing
  const cellAt = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: Math.floor(((e.clientX - r.left) / r.width) * W), y: Math.floor(((e.clientY - r.top) / r.height) * H) };
  };
  function apply(x: number, y: number, first: boolean) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (tool === 'case') {
      if (!first) return;
      const near = sc.firstCases.findIndex((j) => Math.abs((j % W) - x) <= 1 && Math.abs(((j / W) | 0) - y) <= 1);
      if (near >= 0) sc.firstCases.splice(near, 1);
      else { sc.pop.people[i] = 1; sc.firstCases.push(i); }
    } else {
      const r = brush - 1;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + r) continue;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (tool === 'vaccinate') { if (sc.pop.people[j]) sc.response.painted[j] = 1; }
        else if (tool === 'unvaccinate') sc.response.painted[j] = 0;
        else if (tool === 'people') sc.pop.people[j] = 1;
        else { sc.pop.people[j] = 0; sc.response.painted[j] = 0; }
      }
      if (tool === 'vaccinate' && sc.response.strategy !== 'mine') setStrategy('mine');
    }
    sc.firstCases = sc.firstCases.filter((j) => sc.pop.people[j]);
    stop(); save(); draw(); summary();
  }
  let painting = false;
  canvas.addEventListener('pointerdown', (e) => {
    painting = true; canvas.setPointerCapture(e.pointerId);
    const c = cellAt(e); cursor = { ...c, shown: false }; apply(c.x, c.y, true);
  });
  canvas.addEventListener('pointermove', (e) => { if (painting) { const c = cellAt(e); apply(c.x, c.y, false); } });
  canvas.addEventListener('pointerup', () => { painting = false; });
  canvas.addEventListener('pointercancel', () => { painting = false; });
  canvas.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 5 : 1;
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (move[e.key]) {
      e.preventDefault();
      cursor = { x: Math.max(0, Math.min(W - 1, cursor.x + move[e.key][0])), y: Math.max(0, Math.min(H - 1, cursor.y + move[e.key][1])), shown: true };
      draw();
      const i = cursor.y * W + cursor.x;
      const who = !sc.pop.people[i] ? 'nobody lives here' : live ? ['', 'well', 'ill', 'recovered', 'vaccinated'][live.state[i]] : sc.response.painted[i] ? 'in your vaccination plan' : 'not vaccinated';
      status.textContent = `Cursor at ${cursor.x + 1}, ${cursor.y + 1}: ${who}.`;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault(); cursor.shown = true; apply(cursor.x, cursor.y, true);
    }
  });
  canvas.addEventListener('blur', () => { if (cursor.shown) { cursor.shown = false; draw(); } });
  onFileDrop(canvas, (f) => openFile(f));

  // ---------------------------------------------------------------- Outbreaks
  /** First cases for one run: the marked ones, or one person picked at random. */
  const firstCases = (rng: () => number) => {
    if (sc.firstCases.length) return sc.firstCases;
    for (let t = 0; t < 5000; t++) { const i = (rng() * W * H) | 0; if (sc.pop.people[i]) return [i]; }
    return [];
  };
  const responseFor = (s: Strategy): Response => ({ ...sc.response, strategy: s });

  function start() {
    if (!people()) { status.textContent = 'Nobody lives on this map yet. Paint some people, or press New map.'; return; }
    batch = null;
    live = new Outbreak(sc.pop, sc.disease, sc.response, firstCases(mulberry32((Math.random() * 1e9) | 0)), mulberry32((Math.random() * 1e9) | 0));
    running = true;
    runBtn.replaceChildren(icon('pause'), 'Pause');
    drawCurve();
  }
  function stop() { live = null; running = false; runBtn.replaceChildren(icon('play'), 'Start an outbreak'); drawCurve(); }
  const runBtn = h('button.primary', { onclick: () => {
    if (running) { running = false; runBtn.replaceChildren(icon('play'), 'Carry on'); return; }
    if (live && !live.over) { running = true; runBtn.replaceChildren(icon('pause'), 'Pause'); return; }
    start();
  } }, icon('play'), 'Start an outbreak');

  function compare() {
    if (!people()) { status.textContent = 'Nobody lives on this map yet.'; return; }
    stop(); draw();
    const painted = sc.response.painted.some((v, i) => v && sc.pop.people[i]);
    const strategies: Strategy[] = ['none', 'random', 'ring', ...(painted ? ['mine' as const] : [])];
    batch = { tallies: strategies.map(() => new Tally(people())), strategies, done: 0, seeds: (Math.random() * 1e9) | 0 };
    results.replaceChildren(h('p.small.dim', {}, `Running ${RUNS} outbreaks for each of ${strategies.length} responses, with the same random numbers for each…`));
  }
  function runBatchSlice() {
    if (!batch) return;
    const until = performance.now() + 12;
    while (batch.done < RUNS && performance.now() < until) {
      // Every response faces the same outbreak k: same first case, same random numbers.
      batch.strategies.forEach((s, m) => {
        const rng = mulberry32(batch!.seeds + batch!.done * 7919);
        batch!.tallies[m].add(runOutbreak(sc.pop, sc.disease, responseFor(s), firstCases(rng), rng));
      });
      batch.done++;
    }
    status.textContent = `Ran ${batch.done} of ${RUNS} outbreaks for each response.`;
    if (batch.done >= RUNS) { const b = batch; batch = null; report(b.strategies, b.tallies); }
  }

  const pct = (v: number, n: number) => `${n ? Math.round((v / n) * 100) : 0}%`;
  const num = (v: number) => Math.round(v).toLocaleString('en-US');
  function report(strategies: Strategy[], tallies: Tally[]) {
    const n = people();
    const base = tallies[0].meanInfected();
    const label = (s: Strategy) => STRATEGIES.find((x) => x.id === s)!.short;
    const head = h('tr', {}, ...['Response', 'Doses', 'Ill on average', 'Big outbreak', 'Saved per dose'].map((t) => h('th', { scope: 'col' }, t)));
    const rows = strategies.map((s, k) => {
      const t = tallies[k];
      const saved = base - t.meanInfected(), doses = t.meanDoses();
      return h('tr', {}, h('th', { scope: 'row' }, label(s)), h('td', {}, num(doses)), h('td', {}, `${num(t.meanInfected())} (${pct(t.meanInfected(), n)})`),
        h('td', {}, `${Math.round(t.chanceOver(BIG) * 100)}%`), h('td', {}, s === 'none' || doses < 1 ? '–' : (saved / doses).toFixed(2)));
    });
    const chart = h('canvas.outbreak-curve', { 'aria-label': 'Average number ill each day for each response' });
    const out: HTMLElement[] = [
      h('div.table-scroll', { tabindex: '0', role: 'region', 'aria-label': 'Results table' }, h('table.fire-table', {}, h('caption.sr', {}, 'How each response did'), h('thead', {}, head), h('tbody', {}, ...rows))),
      h('p.small.dim', {}, `"Big outbreak" is the share of outbreaks that reached more than ${BIG * 100}% of the ${num(n)} people.`),
      chart,
    ];
    let best = 1;
    for (let k = 2; k < strategies.length; k++) if (tallies[k].meanInfected() < tallies[best].meanInfected()) best = k;
    if (strategies.length > 1) {
      const t = tallies[best];
      out.push(h('p', {}, base - t.meanInfected() > 0.5
        ? `${STRATEGIES.find((x) => x.id === strategies[best])!.label} did best here: about ${num(t.meanInfected())} ill on average instead of ${num(base)}.`
        : 'No response made much difference to these outbreaks. Try more doses, a shorter time to find cases, or isolation.'));
    }
    const ring = strategies.indexOf('ring'), rnd = strategies.indexOf('random');
    if (ring > 0 && rnd > 0 && tallies[ring].meanDoses() < tallies[rnd].meanDoses() * 0.8 && tallies[ring].meanInfected() <= tallies[rnd].meanInfected() * 1.1)
      out.push(h('p.small', {}, `The ring used ${num(tallies[ring].meanDoses())} doses on average against ${num(tallies[rnd].meanDoses())} for random vaccination, because it only spends them where the disease is.`));
    results.replaceChildren(...out);
    requestAnimationFrame(() => drawChart(chart, strategies.map((s, k) => ({ values: tallies[k].meanCurve(), color: COLOURS[s], label: label(s), width: 2 })), { xLabel: 'day', yLabel: 'ill on average', yMin: 0, legend: true }));
  }

  // ---------------------------------------------------------------- Files
  function setScenario(next: OutbreakScenario, msg: string) {
    sc = next; stop(); results.replaceChildren();
    r0Ctl.input.value = String(sc.disease.r0); r0Ctl.out.textContent = sc.disease.r0.toFixed(1);
    daysCtl.input.value = String(sc.disease.days); daysCtl.out.textContent = `${sc.disease.days} days`;
    travelCtl.input.value = String(Math.round(sc.disease.travel * 100)); travelCtl.out.textContent = `${Math.round(sc.disease.travel * 100)}%`;
    syncResponse(); save(); draw(); summary();
    status.textContent = msg;
  }
  function openFile(f: File) {
    f.text().then((t) => {
      const s = outbreakFromJSON(t);
      if (s.pop.w !== W || s.pop.h !== H) throw new Error(`the map is ${s.pop.w} × ${s.pop.h}, not ${W} × ${H}`);
      setScenario(s, `Opened ${f.name}.`);
    }).catch((e: Error) => { status.textContent = `Could not open ${f.name}: ${e.message}`; });
  }
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
  fileInput.addEventListener('change', () => { const f = fileInput.files?.[0]; if (f) openFile(f); fileInput.value = ''; });
  const download = (blob: Blob, name: string) => {
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  // ---------------------------------------------------------------- Controls
  const status = h('p.readout.fire-status', { id: 'outbreak-status', 'aria-live': 'polite' });
  const results = h('div.fire-results', { 'aria-live': 'polite' });
  const summaryEl = h('p.small.dim');
  const diseaseNote = h('p.small.dim');
  function summary() {
    const n = people();
    let plan = 0;
    for (let i = 0; i < W * H; i++) if (sc.response.painted[i] && sc.pop.people[i]) plan++;
    summaryEl.textContent = `${num(n)} people. Your plan vaccinates ${num(plan)} (${pct(plan, n)}). ${sc.firstCases.length ? `${sc.firstCases.length} first case${sc.firstCases.length === 1 ? '' : 's'} marked.` : 'No first case marked, so each outbreak starts with someone at random.'}`;
    const t = transmission(sc.pop, sc.disease);
    diseaseNote.textContent = `Each day a case meets about ${t.k.toFixed(1)} people, and passes it to each with a ${(t.daily * 100).toFixed(1)}% chance. `
      + (t.capped ? `That is the most this map allows: a case here can infect at most ${t.k.toFixed(1)} people, less than R0.` : `If everyone mixed freely, ${Math.round(herdThreshold(sc.disease.r0) * 100)}% would need to be immune to stop it spreading.`);
    dosesCtl.input.max = String(n);
    dosesCtl.out.textContent = dosesText(sc.response.doses);
  }

  const toolBtns = TOOLS.map((t) => {
    const b = h('button.game-option', { title: t.hint, 'aria-pressed': String(t.id === tool), onclick: () => { tool = t.id; toolBtns.forEach((x, k) => { x.classList.toggle('on', TOOLS[k].id === tool); x.setAttribute('aria-pressed', String(TOOLS[k].id === tool)); }); } }, t.label);
    b.classList.toggle('on', t.id === tool);
    return b;
  });
  const changed = () => { stop(); save(); summary(); draw(); };
  const brushCtl = slider('Brush', 1, 6, 1, brush, (v) => { brush = v; }, (v) => `${v * 2 - 1} square${v > 1 ? 's' : ''} wide`);
  const r0Ctl = slider('R0', 0.5, 8, 0.1, sc.disease.r0, (v) => { sc.disease.r0 = v; changed(); }, (v) => v.toFixed(1));
  const daysCtl = slider('Infectious for', 2, 14, 1, sc.disease.days, (v) => { sc.disease.days = v; changed(); }, (v) => `${v} days`);
  const travelCtl = slider('Contacts far away', 0, 20, 1, Math.round(sc.disease.travel * 100), (v) => { sc.disease.travel = v / 100; changed(); }, (v) => `${v}%`);
  const dosesText = (v: number) => `${num(v)} (${pct(v, people())})`;
  const dosesCtl = slider('Doses', 0, Math.max(1, people()), 10, sc.response.doses, (v) => { sc.response.doses = v; changed(); }, dosesText);
  const radiusCtl = slider('Ring radius', 1, 5, 1, sc.response.radius, (v) => { sc.response.radius = v; changed(); }, (v) => `${v} square${v > 1 ? 's' : ''}`);
  const delayCtl = slider('Days to find a case', 0, 10, 1, sc.response.delay, (v) => { sc.response.delay = v; changed(); }, (v) => `${v} day${v === 1 ? '' : 's'}`);
  const isolateCtl = toggle('Isolate cases once found', sc.response.isolate, (v) => { sc.response.isolate = v; changed(); });
  const strategySel = select(STRATEGIES.map((s) => ({ value: s.id, label: s.label })), sc.response.strategy, (v) => setStrategy(v));
  strategySel.setAttribute('aria-label', 'Response for one outbreak');
  function setStrategy(s: Strategy) { sc.response.strategy = s; syncResponse(); changed(); }
  function syncResponse() {
    const r = sc.response;
    strategySel.value = r.strategy;
    dosesCtl.input.value = String(r.doses); dosesCtl.out.textContent = dosesText(r.doses);
    radiusCtl.input.value = String(r.radius); radiusCtl.out.textContent = `${r.radius} square${r.radius > 1 ? 's' : ''}`;
    delayCtl.input.value = String(r.delay); delayCtl.out.textContent = `${r.delay} day${r.delay === 1 ? '' : 's'}`;
    isolateCtl.input.checked = r.isolate;
  }
  syncResponse();

  const swatches = (['well', 'ill', 'recovered', 'vaccinated'] as const).map((k) => ({ k, i: h('i') }));
  const legend = h('div.fire-keys', {}, ...swatches.map(({ k, i }) => h('span.fire-key', {}, i, k[0].toUpperCase() + k.slice(1))));
  function paintLegend() { for (const { k, i } of swatches) i.style.background = `rgb(${pal[k].map(Math.round).join(',')})`; }
  paintLegend();

  root.append(h('div.game.fire.outbreak', {},
    h('header.view-head', {},
      h('h1', {}, 'Outbreak planner'),
      h('p', {}, 'Epidemiologists use grid models like this one to plan vaccine campaigns: each square is a person, and a disease passes from the infectious to the people they meet. You have a limited supply of vaccine. Spend it all at once at random, wait and vaccinate a ring around each case once it is found (the strategy that ended smallpox), or choose who gets it yourself, and compare the outcomes over a hundred outbreaks.')),
    h('div.fire-layout', {},
      h('section.panel.fire-tools', {},
        h('h2', {}, 'The map'),
        h('div.game-options.fire-toolset', { role: 'group', 'aria-label': 'Tool' }, ...toolBtns),
        brushCtl.el,
        legend,
        h('div.fire-buttons', {},
          h('button', { onclick: () => setScenario(defaultScenario((Math.random() * 1e9) | 0), 'A new map of towns. The ring marks the first case.') }, 'New map'),
          h('button', { onclick: () => fileInput.click(), title: 'A saved .json scenario' }, icon('upload'), 'Open…'),
          h('button', { onclick: () => download(new Blob([outbreakToJSON(sc)], { type: 'application/json' }), 'outbreak-scenario.json') }, 'Save scenario'),
          fileInput),
        summaryEl,
        h('h2', {}, 'The disease'),
        r0Ctl.el, daysCtl.el, travelCtl.el,
        diseaseNote),
      h('section.panel.fire-stage', {},
        h('div.fire-bar', {}, runBtn, h('button', { onclick: () => { stop(); draw(); } }, 'Clear'), h('span.fire-spacer'), h('label.fire-inline', {}, h('span', {}, 'Response'), strategySel)),
        canvas,
        curveCanvas,
        status),
      h('section.panel.fire-analysis', {},
        h('h2', {}, 'The response'),
        dosesCtl.el, radiusCtl.el, delayCtl.el, isolateCtl.el,
        h('p.small.dim', {}, `Doses are shared by random and ring vaccination; your own plan uses the people you painted. One outbreak proves little, so this runs ${RUNS} with each response and counts.`),
        h('div.fire-buttons', {},
          h('button.primary', { onclick: compare }, 'Compare responses'),
          h('button', { onclick: () => canvas.toBlob((b) => b && download(b, 'outbreak-map.png')) }, 'Save map image')),
        results,
        h('details.why', {},
          h('summary', {}, 'How the model works'),
          h('dl', {},
            h('dt', {}, 'The local rule'),
            h('dd', {}, 'Each square is empty or one person, who is well, ill, recovered or vaccinated. Every day each ill person meets the eight people around them; with the "far away" chance, a meeting is with someone anywhere on the map instead, like a trip to another town. Each meeting with someone well passes the disease on with a fixed chance, set so that one case among people with no immunity infects R0 others on average. After the infectious days, a case recovers and cannot catch it again.'),
            h('dt', {}, 'Why it adds up'),
            h('dd', {}, 'In a crowd where everyone meets everyone, cases grow by a factor of R0 each generation until 1 − 1/R0 of people are immune, the herd immunity threshold. On a map, neighbours share neighbours: a case\'s contacts are often already ill or recovered, so the disease advances as a front at a steady speed instead of exploding, and it can be fenced. A ring of vaccinated people around each case cuts off the front where it is, which is why ring vaccination needs far fewer doses than vaccinating everyone. Travel undoes this: each trip can seed a new front behind the fence, and outbreaks speed up.'),
            h('dt', {}, 'Try this'),
            h('dd', {}, 'Compare the responses with the defaults. Then raise "contacts far away" to 10% and compare again: the ring struggles, because cases appear far from known ones. Set "days to find a case" longer than the infectious days and the ring never fires, since cases recover before they are found. Paint a wall of vaccine around the first town with "far away" at 0%, then at 5%.'),
            h('dt', {}, 'Limits'),
            h('dd', {}, 'Real people do not live on a grid, meet the same eight people, or all stay infectious for the same number of days, and vaccines here work at once and always. Public health teams use models of this kind, fitted to real contact data, alongside many others: use this to build intuition about why speed, travel and targeting matter, not to make decisions about a real outbreak.'))))),
  ));

  function loop() {
    raf = requestAnimationFrame(loop);
    if (batch) { runBatchSlice(); return; }
    if (live && running && (frame++ & 3) === 0) {
      live.step();
      const n = people();
      if (live.over) {
        running = false;
        runBtn.replaceChildren(icon('play'), 'Start an outbreak');
        status.textContent = `The outbreak ended on day ${live.day}. ${num(live.infected)} people (${pct(live.infected, n)}) were ill at some point; ${num(live.dosesUsed)} doses were used.`;
        if (live.infected < 10) status.textContent += ' It fizzled out early, which happens by chance. Start another, or compare responses to see the odds.';
      } else status.textContent = `Day ${live.day}: ${num(live.ill)} ill now, ${num(live.infected)} so far (${pct(live.infected, n)}), ${num(live.dosesUsed)} doses used.`;
      draw(); drawCurve();
    }
  }

  draw();
  summary();
  status.textContent = 'Press Start an outbreak, or paint the map first.';

  return {
    activate() { active = true; draw(); drawCurve(); if (!raf) loop(); },
    deactivate() { active = false; cancelAnimationFrame(raf); raf = 0; running = false; if (live && !live.over) runBtn.replaceChildren(icon('play'), 'Carry on'); },
    get active() { return active; },
  };
}
