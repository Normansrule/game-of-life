/**
 * Fire planner: the wildfire cellular automaton of Alexandridis et al. (2008)
 * on a landscape you can shape. Paint fuel and firebreaks, mark homes and
 * where fires start, set the wind, then run one fire or a hundred: the risk
 * map shows how often each cell burned, and each home gets its chance of
 * being reached and a typical arrival time. "Do my firebreaks help?" runs the
 * same fires with and without your breaks and compares.
 */
import {
  Density, Fuel, type Landscape, LiveFire, RiskMap, type Scenario, elevationFromPixels, emptyLandscape,
  fuelFromTerrain, generateTerrain, runFire, scenarioFromJSON, scenarioToJSON, spreadTable,
} from '../engine/wildfire';
import { mulberry32 } from '../engine/census';
import { h, onFileDrop, select, slider } from './dom';
import { icon } from './icons';
import { onTheme, rgb } from './theme';
import { type RGB, mix } from './demos';

const W = 160, H = 100, SCALE = 4;
const STORE = 'life-tree:fire:v1';
const RUNS = 100;

type Tool = 'grass' | 'shrub' | 'forest' | 'clear' | 'break' | 'unbreak' | 'ignite' | 'home';
const TOOLS: { id: Tool; label: string; hint: string }[] = [
  { id: 'grass', label: 'Grass', hint: 'Paint grass and farmland' },
  { id: 'shrub', label: 'Shrub', hint: 'Paint shrub and thickets' },
  { id: 'forest', label: 'Forest', hint: 'Paint pine forest' },
  { id: 'clear', label: 'Bare', hint: 'Paint ground that cannot burn: rock, water, roads, buildings' },
  { id: 'break', label: 'Firebreak', hint: 'Cut a firebreak. It can be switched off to compare.' },
  { id: 'unbreak', label: 'Remove break', hint: 'Remove a firebreak' },
  { id: 'ignite', label: 'Fire start', hint: 'Mark or unmark a place where a fire might start' },
  { id: 'home', label: 'Home', hint: 'Mark or unmark a home or anything else to protect' },
];
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

function defaultScenario(seed: number): Scenario {
  const rng = mulberry32(seed);
  const land = emptyLandscape(W, H, 30);
  land.elevation.set(generateTerrain(W, H, 300, rng));
  fuelFromTerrain(land, rng, 12);
  // A road across the valley and a village by it, so there is something to protect from the start.
  const homes: number[] = [];
  for (let x = 0; x < W; x++) { const y = Math.round(H * 0.62 + Math.sin(x / 14) * 6); land.fuel[y * W + x] = Fuel.None; land.fuel[(y + 1) * W + x] = Fuel.None; }
  for (const [x, dy] of [[110, -3], [116, 3], [122, -4], [128, 2]]) {
    const y = Math.round(H * 0.62 + Math.sin(x / 14) * 6) + dy;
    homes.push(y * W + x);
  }
  // Start the fire in forest or shrub near the west edge, where it will take hold.
  let start = Math.round(H * 0.35) * W + 30;
  for (let r = 0; r < 40; r++) {
    const hit = [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]].map(([dx, dy]) => (Math.round(H * 0.35) + dy) * W + 30 + dx)
      .find((i) => i >= 0 && i < W * H && land.fuel[i] >= Fuel.Shrub && land.density[i] !== Density.Sparse);
    if (hit !== undefined) { start = hit; break; }
  }
  return { land, wind: { speed: 6, towards: 90 }, ignitions: [start], homes };
}

function load(): Scenario | null {
  try { const t = localStorage.getItem(STORE); return t ? scenarioFromJSON(t) : null; } catch { return null; }
}

export function createFireView(root: HTMLElement) {
  let sc: Scenario = load() ?? defaultScenario(7);
  let land: Landscape = sc.land;
  let tool: Tool = 'break';
  let brush = 1;
  let relief = Math.max(1, Math.round(Math.max(...land.elevation)));
  let source: 'points' | 'anywhere' = 'points';
  let layer: 'map' | 'risk' = 'map';
  let fire: LiveFire | null = null;
  let running = false;
  let risk: RiskMap | null = null;
  /** A batch of fires being run a few per frame: one risk map, or two for the comparison. */
  let batch: { maps: RiskMap[]; tables: Float32Array[]; done: number; seeds: number; onDone: () => void } | null = null;
  let cursor = { x: W >> 1, y: H >> 1, shown: false };
  let active = false;
  let raf = 0;
  let saveTimer = 0;

  const save = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(() => { try { localStorage.setItem(STORE, scenarioToJSON(sc)); } catch { /* storage full or private: the scenario lasts for this visit */ } }, 400); };

  // ---------------------------------------------------------------- Drawing
  const canvas = h('canvas.fire-map', { width: W * SCALE, height: H * SCALE, tabindex: '0', role: 'application', 'aria-label': 'Landscape map. Arrow keys move the cursor, Space applies the chosen tool.', 'aria-describedby': 'fire-status' });
  const ctx = canvas.getContext('2d')!;
  const base = document.createElement('canvas');
  base.width = W; base.height = H;
  const bctx = base.getContext('2d')!;
  const img = bctx.createImageData(W, H);

  let pal = makePalette();
  function makePalette() {
    const pine = rgb('--data-pine');
    return {
      grass: [214, 196, 120] as RGB, shrub: mix([150, 150, 82], pine, 0.25), forest: mix([58, 96, 58], pine, 0.3),
      bare: [200, 194, 182] as RGB, water: [150, 178, 196] as RGB, brk: [150, 104, 60] as RGB,
      burning: [255, 170, 40] as RGB, burned: [52, 46, 44] as RGB,
    };
  }
  onTheme(() => { pal = makePalette(); draw(); });

  /** Light from the north-west, so hills read as hills. */
  function shade(i: number): number {
    const x = i % W, y = (i / W) | 0, e = land.elevation;
    const l = e[y * W + Math.max(0, x - 1)], r = e[y * W + Math.min(W - 1, x + 1)];
    const u = e[Math.max(0, y - 1) * W + x], d = e[Math.min(H - 1, y + 1) * W + x];
    const dzdx = (r - l) / (2 * land.cell), dzdy = (d - u) / (2 * land.cell);
    const s = 1 - (dzdx + dzdy) * 1.2;
    return Math.max(0.55, Math.min(1.25, s));
  }

  function riskColour(p: number): RGB {
    if (p <= 0) return [0, 0, 0];
    const stops: RGB[] = [[255, 236, 150], [250, 170, 60], [220, 80, 40], [140, 20, 30]];
    const t = Math.min(0.999, p) * (stops.length - 1), k = Math.floor(t);
    return mix(stops[k], stops[k + 1], t - k);
  }

  function draw() {
    const d = img.data;
    const maxP = risk ? 1 : 0;
    for (let i = 0; i < W * H; i++) {
      let c: RGB;
      const f = land.fuel[i];
      if (land.breaks[i]) c = pal.brk;
      else if (f === Fuel.None) c = land.elevation[i] < 12 ? pal.water : pal.bare;
      else c = f === Fuel.Grass ? pal.grass : f === Fuel.Shrub ? pal.shrub : pal.forest;
      if (f !== Fuel.None && !land.breaks[i] && land.density[i] === Density.Sparse) c = mix(c, pal.bare, 0.3);
      if (f !== Fuel.None && !land.breaks[i] && land.density[i] === Density.Dense) c = mix(c, [20, 40, 20], 0.15);
      const s = shade(i);
      c = [c[0] * s, c[1] * s, c[2] * s];
      if (layer === 'risk' && risk && maxP) {
        const p = risk.chance(i);
        if (p > 0) c = mix(mix(c, [128, 128, 128], 0.5), riskColour(p), 0.85);
      } else if (fire) {
        const t = fire.arrival[i];
        if (t >= 0) c = t >= fire.step && !fire.out ? pal.burning : mix(pal.burned, c, 0.18);
      }
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    bctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(base, 0, 0, W * SCALE, H * SCALE);
    // Contour lines every 50 m.
    ctx.fillStyle = 'rgba(40, 30, 20, 0.22)';
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const a = Math.floor(land.elevation[y * W + x] / 50);
      if (a !== Math.floor(land.elevation[y * W + x + 1] / 50) || a !== Math.floor(land.elevation[(y + 1) * W + x] / 50)) ctx.fillRect(x * SCALE + SCALE / 2, y * SCALE + SCALE / 2, 2, 2);
    }
    for (const i of sc.ignitions) marker(i, 'ignite');
    sc.homes.forEach((i, k) => marker(i, 'home', k + 1));
    windArrow();
    if (cursor.shown) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      const r = (tool === 'ignite' || tool === 'home' ? 0 : brush - 1) * SCALE;
      ctx.strokeRect(cursor.x * SCALE - r - 1, cursor.y * SCALE - r - 1, SCALE + 2 * r + 2, SCALE + 2 * r + 2);
    }
  }

  function marker(i: number, kind: 'ignite' | 'home', n = 0) {
    const x = (i % W) * SCALE + SCALE / 2, y = ((i / W) | 0) * SCALE + SCALE / 2;
    ctx.save();
    ctx.lineWidth = 2;
    if (kind === 'ignite') {
      ctx.fillStyle = '#e0452b'; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.quadraticCurveTo(x + 7, y - 1, x + 4, y + 5); ctx.quadraticCurveTo(x, y + 8, x - 4, y + 5); ctx.quadraticCurveTo(x - 7, y - 1, x, y - 9); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#2d3a63'; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(x - 7, y + 6); ctx.lineTo(x - 7, y - 1); ctx.lineTo(x, y - 8); ctx.lineTo(x + 7, y - 1); ctx.lineTo(x + 7, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '600 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(n), x, y + 1.5);
    }
    ctx.restore();
  }

  function windArrow() {
    if (sc.wind.speed <= 0) return;
    const cx = W * SCALE - 44, cy = 44, a = (sc.wind.towards * Math.PI) / 180, len = 14 + sc.wind.speed * 1.2;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.translate(cx, cy); ctx.rotate(a);
    ctx.strokeStyle = '#2b2620'; ctx.fillStyle = '#2b2620'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, len / 2); ctx.lineTo(0, -len / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -len / 2 - 6); ctx.lineTo(-6, -len / 2 + 3); ctx.lineTo(6, -len / 2 + 3); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#2b2620'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${sc.wind.speed} m/s`, cx, cy + 28);
  }

  // ---------------------------------------------------------------- Editing
  const cellAt = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: Math.floor(((e.clientX - r.left) / r.width) * W), y: Math.floor(((e.clientY - r.top) / r.height) * H) };
  };
  function apply(x: number, y: number, first: boolean) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (tool === 'ignite' || tool === 'home') {
      if (!first) return;
      const list = tool === 'ignite' ? sc.ignitions : sc.homes;
      const near = list.findIndex((j) => Math.abs((j % W) - x) <= 1 && Math.abs(((j / W) | 0) - y) <= 1);
      if (near >= 0) list.splice(near, 1); else list.push(i);
      if (tool === 'home') risk = null;
    } else {
      const r = brush - 1;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + r) continue;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (tool === 'break') land.breaks[j] = 1;
        else if (tool === 'unbreak') land.breaks[j] = 0;
        else land.fuel[j] = tool === 'grass' ? Fuel.Grass : tool === 'shrub' ? Fuel.Shrub : tool === 'forest' ? Fuel.Forest : Fuel.None;
      }
      risk = null;
    }
    stopFire();
    save();
    draw();
    summary();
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
      status.textContent = `Cursor at ${cursor.x + 1}, ${cursor.y + 1}: ${Math.round(land.elevation[i])} m, ${land.breaks[i] ? 'firebreak' : ['bare ground', 'grass', 'shrub', 'forest'][land.fuel[i]]}.`;
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault(); cursor.shown = true; apply(cursor.x, cursor.y, true);
    }
  });
  canvas.addEventListener('blur', () => { if (cursor.shown) { cursor.shown = false; draw(); } });
  onFileDrop(canvas, (f) => openFile(f));

  // ---------------------------------------------------------------- Fires
  const table = (withBreaks = true) => spreadTable(land, sc.wind, withBreaks);
  function startFire() {
    if (!sc.ignitions.length) { status.textContent = 'Mark at least one fire start first: choose Fire start and click the map.'; return; }
    layer = 'map'; syncLayer();
    fire = new LiveFire(land, table(), sc.ignitions);
    running = true;
    runBtn.replaceChildren(icon('pause'), 'Pause');
  }
  function stopFire() { fire = null; running = false; runBtn.replaceChildren(icon('play'), 'Start a fire'); }
  const runBtn = h('button.primary', { onclick: () => {
    if (running) { running = false; runBtn.replaceChildren(icon('play'), 'Carry on'); return; }
    if (fire && !fire.out) { running = true; runBtn.replaceChildren(icon('pause'), 'Pause'); return; }
    startFire();
  } }, icon('play'), 'Start a fire');

  /** The fire starts for run k of a batch: the marked points, or one random burnable cell. */
  const starts = (rng: () => number) => {
    if (source === 'points' && sc.ignitions.length) return sc.ignitions;
    for (let t = 0; t < 1000; t++) { const i = (rng() * W * H) | 0; if (land.fuel[i] !== Fuel.None && !land.breaks[i]) return [i]; }
    return [];
  };
  function startBatch(compare: boolean) {
    if (source === 'points' && !sc.ignitions.length) { status.textContent = 'Mark a fire start, or choose "anywhere" for where fires begin.'; return; }
    stopFire();
    const tables = compare ? [table(true), table(false)] : [table(true)];
    const maps = tables.map(() => new RiskMap(W * H, sc.homes));
    const seeds = (Math.random() * 1e9) | 0;
    batch = { maps, tables, done: 0, seeds, onDone: () => {
      risk = maps[0];
      layer = 'risk'; syncLayer();
      if (compare) report(maps[0], maps[1]); else report(maps[0]);
      draw();
    } };
    results.replaceChildren(h('p.small.dim', {}, `Running ${RUNS} fires${compare ? ' twice, with and without your firebreaks' : ''}…`));
  }
  function runBatchSlice() {
    if (!batch) return;
    const until = performance.now() + 12;
    while (batch.done < RUNS && performance.now() < until) {
      // Both versions of fire k use the same random numbers, so any difference comes from the breaks.
      batch.tables.forEach((t, m) => {
        const rng = mulberry32(batch!.seeds + batch!.done * 7919);
        batch!.maps[m].add(runFire(land, t, starts(rng), rng));
      });
      batch.done++;
    }
    status.textContent = `Ran ${batch.done} of ${RUNS} fires.`;
    if (batch.done >= RUNS) { const b = batch; batch = null; b.onDone(); }
  }

  const ha = (cells: number) => (cells * land.cell * land.cell) / 10000;
  const fmtHa = (v: number) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1));
  function report(m: RiskMap, without?: RiskMap) {
    const rows = m.watched();
    const rowsOff = without?.watched();
    const out: HTMLElement[] = [];
    out.push(h('p', {}, without
      ? `Average area burned: ${fmtHa(ha(m.meanBurned()))} ha with your firebreaks, ${fmtHa(ha(without.meanBurned()))} ha without them.`
      : `Average area burned: ${fmtHa(ha(m.meanBurned()))} ha over ${m.runs} fires.`));
    if (rows.length) {
      const head = h('tr', {}, h('th', { scope: 'col' }, 'Home'), h('th', { scope: 'col' }, 'Reached'), h('th', { scope: 'col' }, 'Typical arrival'), ...(rowsOff ? [h('th', { scope: 'col' }, 'Without breaks')] : []));
      const body = rows.map((r, k) => h('tr', {}, h('th', { scope: 'row' }, String(k + 1)), h('td', {}, `${Math.round(r.chance * 100)}%`), h('td', {}, r.median === null ? 'never' : `step ${r.median}`),
        ...(rowsOff ? [h('td', {}, `${Math.round(rowsOff[k].chance * 100)}%`)] : [])));
      out.push(h('table.fire-table', {}, h('caption.sr', {}, 'Chance each home is reached'), h('thead', {}, head), h('tbody', {}, ...body)));
    } else out.push(h('p.small.dim', {}, 'Mark homes with the Home tool to get a chance and an arrival time for each.'));
    if (without && !land.breaks.some((v) => v === 1)) out.push(h('p.small', {}, 'You have no firebreaks yet. Choose Firebreak and draw one, then ask again.'));
    else if (without) {
      const saved = ha(without.meanBurned() - m.meanBurned());
      out.push(h('p.small', {}, saved > 0.05 ? `Your firebreaks save about ${fmtHa(saved)} ha per fire on average.` : 'Your firebreaks make little difference to these fires. Try placing them across the direction the fire runs, downwind of where it starts.'));
    }
    results.replaceChildren(...out);
  }

  // ---------------------------------------------------------------- Terrain and files
  function setScenario(next: Scenario, msg: string) {
    sc = next; land = sc.land; risk = null; stopFire();
    relief = Math.max(1, Math.round(Math.max(...land.elevation)));
    reliefCtl.input.value = String(Math.min(600, relief)); reliefCtl.out.textContent = `${relief} m`;
    windSpeed.input.value = String(sc.wind.speed); windSpeed.out.textContent = `${sc.wind.speed} m/s`;
    windFrom.value = String(Math.round(((sc.wind.towards + 180) % 360) / 45) % 8);
    cellCtl.input.value = String(land.cell); cellCtl.out.textContent = `${land.cell} m`;
    save(); draw(); summary();
    status.textContent = msg;
  }
  function newLandscape() { setScenario(defaultScenario((Math.random() * 1e9) | 0), 'A new landscape. Fires start at the red flame; the village by the road is numbered.'); }
  function openFile(f: File) {
    if (/\.json$/i.test(f.name) || f.type === 'application/json') {
      f.text().then((t) => setScenario(scenarioFromJSON(t), `Opened ${f.name}.`)).catch((e: Error) => { status.textContent = `Could not open ${f.name}: ${e.message}`; });
      return;
    }
    if (!f.type.startsWith('image/')) { status.textContent = 'Open a heightmap image (PNG or JPEG) or a saved Fire planner file (.json).'; return; }
    const url = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = Math.min(1024, im.naturalWidth); c.height = Math.min(1024, im.naturalHeight);
      const g = c.getContext('2d')!;
      g.drawImage(im, 0, 0, c.width, c.height);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      URL.revokeObjectURL(url);
      land.elevation.set(elevationFromPixels(px, c.width, c.height, W, H, relief));
      fuelFromTerrain(land, Math.random, 12);
      risk = null; stopFire(); save(); draw(); summary();
      status.textContent = `Heightmap ${f.name} loaded: black is 0 m and white is ${relief} m. Fuel was guessed from height; paint over it to match the ground.`;
    };
    im.onerror = () => { URL.revokeObjectURL(url); status.textContent = `Could not read ${f.name} as an image.`; };
    im.src = url;
  }
  const fileInput = h('input', { type: 'file', accept: '.json,application/json,image/*', hidden: true });
  fileInput.addEventListener('change', () => { const f = fileInput.files?.[0]; if (f) openFile(f); fileInput.value = ''; });
  const download = (blob: Blob, name: string) => {
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  // ---------------------------------------------------------------- Controls
  const status = h('p.readout.fire-status', { id: 'fire-status', 'aria-live': 'polite' });
  const results = h('div.fire-results', { 'aria-live': 'polite' });
  const summaryEl = h('p.small.dim');
  function summary() {
    let fuel = 0, brk = 0;
    for (let i = 0; i < W * H; i++) { if (land.breaks[i]) brk++; else if (land.fuel[i] !== Fuel.None) fuel++; }
    summaryEl.textContent = `${fmtHa(ha(W * H))} ha (${(W * land.cell / 1000).toFixed(1)} × ${(H * land.cell / 1000).toFixed(1)} km). ${fmtHa(ha(fuel))} ha can burn; ${fmtHa(ha(brk))} ha of firebreaks. ${sc.ignitions.length} fire start${sc.ignitions.length === 1 ? '' : 's'}, ${sc.homes.length} home${sc.homes.length === 1 ? '' : 's'}.`;
  }

  const toolBtns = TOOLS.map((t) => {
    const b = h('button.game-option', { title: t.hint, 'aria-pressed': String(t.id === tool), onclick: () => { tool = t.id; toolBtns.forEach((x, k) => { x.classList.toggle('on', TOOLS[k].id === tool); x.setAttribute('aria-pressed', String(TOOLS[k].id === tool)); }); } }, t.label);
    b.classList.toggle('on', t.id === tool);
    return b;
  });
  const brushCtl = slider('Brush', 1, 6, 1, brush, (v) => { brush = v; }, (v) => `${v * 2 - 1} cell${v > 1 ? 's' : ''} wide`);
  const windSpeed = slider('Wind speed', 0, 20, 1, sc.wind.speed, (v) => { sc.wind.speed = v; risk = null; save(); draw(); }, (v) => `${v} m/s`);
  const windFrom = select(COMPASS.map((c, k) => ({ value: String(k), label: `From the ${c}` })), String(Math.round(((sc.wind.towards + 180) % 360) / 45) % 8), (v) => { sc.wind.towards = (+v * 45 + 180) % 360; risk = null; save(); draw(); });
  windFrom.setAttribute('aria-label', 'Wind direction');
  const reliefCtl = slider('Hill height', 0, 600, 10, Math.min(600, relief), (v) => {
    const k = v / Math.max(1, relief);
    for (let i = 0; i < land.elevation.length; i++) land.elevation[i] *= k;
    relief = Math.max(1, v); risk = null; save(); draw();
  }, (v) => `${v} m`);
  const cellCtl = slider('Cell size', 10, 100, 5, land.cell, (v) => { land.cell = v; risk = null; save(); draw(); summary(); }, (v) => `${v} m`);
  const sourceSel = select([{ value: 'points', label: 'At my fire starts' }, { value: 'anywhere', label: 'Anywhere at random' }], source, (v) => { source = v; });
  sourceSel.setAttribute('aria-label', 'Where fires start in the risk map');
  const layerSel = select([{ value: 'map', label: 'Land and fire' }, { value: 'risk', label: 'Risk map' }], layer, (v) => { layer = v; syncLayer(); if (layer === 'risk' && !risk) status.textContent = 'No risk map yet: press Risk map to run the fires.'; draw(); });
  layerSel.setAttribute('aria-label', 'Map layer');
  const riskKey = h('div.fire-riskkey', { 'aria-hidden': 'true' }, h('span', {}, 'Share of fires that reached each square: 0%'), h('i'), h('span', {}, '100%'));
  const syncLayer = () => { layerSel.value = layer; riskKey.hidden = layer !== 'risk'; };
  syncLayer();

  const legendSwatch = (c: string, label: string) => h('span.fire-key', {}, h('i', { style: `background:${c}` }), label);

  root.append(h('div.game.fire', {},
    h('header.view-head', {},
      h('h1', {}, 'Fire planner'),
      h('p', {}, 'Wildfire spread is one of the places cellular automata are used for real. This is the model Alexandridis and colleagues fitted to the 1990 fire on the Greek island of Spetses: every square of land catches fire from a burning neighbour with a chance set by what grows there, the wind and the slope. Shape a landscape, cut firebreaks, mark homes, and find out how often fire reaches them.')),
    h('div.fire-layout', {},
      h('section.panel.fire-tools', {},
        h('h2', {}, 'Shape the land'),
        h('div.game-options.fire-toolset', { role: 'group', 'aria-label': 'Tool' }, ...toolBtns),
        brushCtl.el,
        h('div.fire-keys', {}, legendSwatch('rgb(214,196,120)', 'Grass'), legendSwatch('rgb(132,140,84)', 'Shrub'), legendSwatch('rgb(58,96,62)', 'Forest'), legendSwatch('rgb(150,104,60)', 'Firebreak'), legendSwatch('rgb(200,194,182)', 'Bare')),
        h('h2', {}, 'Weather'),
        windSpeed.el,
        h('label.fire-row', {}, h('span', {}, 'Wind from'), windFrom),
        h('h2', {}, 'Terrain'),
        reliefCtl.el,
        cellCtl.el,
        h('div.fire-buttons', {},
          h('button', { onclick: newLandscape }, 'New landscape'),
          h('button', { onclick: () => fileInput.click(), title: 'A greyscale heightmap image, or a saved .json scenario' }, icon('upload'), 'Open…'),
          h('button', { onclick: () => download(new Blob([scenarioToJSON(sc)], { type: 'application/json' }), 'fire-scenario.json') }, 'Save scenario'),
          fileInput),
        summaryEl),
      h('section.panel.fire-stage', {},
        h('div.fire-bar', {}, runBtn, h('button', { onclick: () => { stopFire(); draw(); } }, 'Clear fire'), h('span.fire-spacer'), h('label.fire-inline', {}, h('span', {}, 'Show'), layerSel)),
        canvas,
        riskKey,
        status),
      h('section.panel.fire-analysis', {},
        h('h2', {}, 'How likely?'),
        h('p.small.dim', {}, `Each fire runs differently, so one fire proves little. These buttons run ${RUNS} and count.`),
        h('label.fire-row', {}, h('span', {}, 'Fires start'), sourceSel),
        h('div.fire-buttons', {},
          h('button.primary', { onclick: () => startBatch(false) }, 'Risk map'),
          h('button', { onclick: () => startBatch(true) }, 'Do my firebreaks help?'),
          h('button', { onclick: () => canvas.toBlob((b) => b && download(b, 'fire-map.png')) }, 'Save map image')),
        results,
        h('details.why', {},
          h('summary', {}, 'How the model works'),
          h('dl', {},
            h('dt', {}, 'The local rule'),
            h('dd', {}, 'Each step, every burning square burns out and lights each of its eight neighbours with chance p = 0.58 × (1 + vegetation) × (1 + density) × wind × slope. Vegetation adds 40% for pine forest and takes 30% off for grass and farmland; density adds 30% for dense growth and takes 40% off for sparse. Wind multiplies the chance by e^(0.045 V) e^(0.131 V (cos θ − 1)), where V is the wind speed and θ the angle between the wind and the direction of spread. Slope multiplies it by e^(0.078 × the slope angle in degrees), so uphill is faster and downhill slower.'),
            h('dt', {}, 'Why it adds up'),
            h('dd', {}, 'Wind tilts the chances: downwind neighbours light almost surely, upwind ones rarely, so the burned area stretches into an ellipse pointing downwind. Hills do the same, because flames lean onto the slope above them. Where the chance is high everywhere, fire races across like the percolation demo above its threshold; where it is low, as in sparse grass on a calm day, fires often go out by themselves. A firebreak works by removing fuel, so it only helps if fire cannot get round it or across a corner.'),
            h('dt', {}, 'Try this'),
            h('dd', {}, 'Run the risk map with the wind from the west, then cut a firebreak between the fire start and the village and ask whether your firebreaks help. Next, turn the wind to come from the south and ask again: a break that saved the village from one wind may do nothing against another. Draw a break diagonally one cell wide and watch fire slip through the corners; a brush of 3 closes the gaps.'),
            h('dt', {}, 'Limits'),
            h('dd', {}, 'A step is the time for fire to cross one square, which depends on the fuel and has to be measured locally, so arrival times are counted in steps. The constants were fitted to one Mediterranean island. Use this to learn and to compare plans roughly, not to make decisions about real fires: fire services use calibrated tools such as FARSITE and Prometheus, with live weather and fuel surveys.'))))),
  ));

  function loop() {
    raf = requestAnimationFrame(loop);
    if (batch) { runBatchSlice(); return; }
    if (fire && running) {
      fire.advance();
      if (fire.out) {
        running = false;
        runBtn.replaceChildren(icon('play'), 'Start a fire');
        const reached = sc.homes.map((i, k) => (fire!.arrival[i] >= 0 ? `home ${k + 1} at step ${fire!.arrival[i]}` : null)).filter(Boolean);
        status.textContent = `The fire went out after ${fire.step} step${fire.step === 1 ? '' : 's'} and burned ${fmtHa(ha(fire.burned))} ha. ${reached.length ? `It reached ${reached.join(', ')}.` : sc.homes.length ? 'No home was reached.' : ''}`
        if (fire.step < 15) status.textContent += ' It went out by itself early, which happens often: each spread is a chance, not a certainty. Start another, or run the risk map to see the odds.';
      } else status.textContent = `Step ${fire.step}: ${fmtHa(ha(fire.burned))} ha burned so far.`;
      draw();
    }
  }

  draw();
  summary();
  status.textContent = 'Choose a tool and draw on the map, or press Start a fire.';

  return {
    activate() { active = true; draw(); if (!raf) loop(); },
    deactivate() { active = false; cancelAnimationFrame(raf); raf = 0; running = false; if (fire && !fire.out) runBtn.replaceChildren(icon('play'), 'Carry on'); },
    get active() { return active; },
  };
}
