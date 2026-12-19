/**
 * Three practical applications for the Applications page, each built on a
 * small, tested model in src/engine/models: percolation (firebreaks and
 * vaccination), floor-field evacuation (exit widths) and Lee's wavefront
 * router (circuit boards and path planning).
 */
import { h, slider } from './dom';
import { drawChart } from './chart';
import { onTheme, rgb } from './theme';
import { type Demo, PixelCanvas, type RGB, at, catGround, lut, mix, themed } from './demos';
import { PERCOLATION_THRESHOLD, burn, crossingChance, randomForest } from '../engine/models/percolation';
import { Evacuation } from '../engine/models/evacuation';
import { makeMaze, tracePath, waveDistances } from '../engine/models/wavefront';

// ---------------------------------------------------------------- Percolation
export function percolationDemo(): Demo {
  const W = 120, H = 80;
  const px = new PixelCanvas(W, H);
  let p = 0.59;
  let g = randomForest(W, H, p);
  let fire: ReturnType<typeof burn> | null = null;
  let t = 0;
  const status = h('span.readout', { 'aria-live': 'polite' });
  const chart = h('canvas.chart.small');
  // Crossing chance by density, measured a few densities per frame so the page stays smooth.
  const DENS = Array.from({ length: 21 }, (_, k) => 0.45 + k * 0.015);
  const chance: number[] = [];
  const pal = themed(() => {
    const ground = catGround(), pine = rgb('--data-pine'), shu = rgb('--data-shu'), ochre = rgb('--data-ochre');
    return { ground, tree: pine, burning: mix(shu, ochre, 0.25), burnt: mix(rgb('--slate'), ground, 0.35) };
  });
  const newForest = () => { g = randomForest(W, H, p); fire = null; t = 0; status.textContent = 'Light the west edge to see if the fire gets across.'; draw(); };
  const light = () => { fire = burn(g, W, H); t = 0; };
  const draw = () => {
    const c = pal();
    px.paint((i) => {
      if (!g[i]) return c.ground;
      if (!fire || fire.time[i] < 0 || fire.time[i] > t) return c.tree;
      return fire.time[i] >= t - 1 ? c.burning : c.burnt;
    });
  };
  const drawCurve = () => {
    const xs = DENS.slice(0, chance.length);
    drawChart(chart, [
      { values: chance, xs, color: '--data-shu', label: 'chance the fire crosses', dots: true, width: 1.5 },
      { values: [0, 1], xs: [PERCOLATION_THRESHOLD, PERCOLATION_THRESHOLD], color: '--muted', label: 'threshold 59.3%', dash: [4, 3] },
    ], { yMin: 0, yMax: 1, xMin: DENS[0], xMax: DENS[DENS.length - 1], legend: true, xLabel: 'tree density', marker: p });
  };
  onTheme(() => { draw(); drawCurve(); });
  newForest();
  const tick = () => {
    if (chance.length < DENS.length) { chance.push(crossingChance(DENS[chance.length], 60, 60, 30)); drawCurve(); }
    if (!fire) return;
    if (t <= fire.steps + 1) {
      t += 2;
      draw();
      if (t > fire.steps + 1) {
        const share = Math.round((fire.burned / Math.max(1, g.reduce((a, b) => a + b, 0))) * 100);
        status.textContent = fire.crossed ? `The fire crossed the forest in ${fire.steps} steps and burned ${share}% of the trees.` : `The fire died out after ${fire.steps} steps, having burned ${share}% of the trees.`;
      }
    }
  };
  const el = h('div', {}, px.canvas, chart, h('div.fig-controls', {},
    slider('Tree density', 0.4, 0.8, 0.01, p, (v) => { p = v; newForest(); drawCurve(); }, (v) => `${Math.round(v * 100)}%`).el,
    h('button', { onclick: newForest }, 'New forest'),
    h('button.primary', { onclick: light }, 'Light the west edge')), h('p.demo-hint', {}, status));
  return { el, tick, reset: newForest };
}

// ---------------------------------------------------------------- Evacuation
export function evacuationDemo(): Demo {
  const W = 48, H = 32;
  const px = new PixelCanvas(W, H);
  let width = 2, density = 0.35;
  let room = new Evacuation(W, H, { exitWidth: width, density });
  let start = room.remaining;
  let left: number[] = [];
  let pause = 0;
  const results: string[] = [];
  const status = h('span.readout', { 'aria-live': 'polite' });
  const chart = h('canvas.chart.small');
  // The floor is shaded by walking distance to the door, so the "slope" people walk down is visible.
  const pal = themed(() => ({ wall: rgb('--slate'), floor: lut([rgb('--board'), mix(rgb('--board'), rgb('--board-edge'), 0.7)], 64), person: rgb('--data-shu'), exit: rgb('--data-pine') }));
  let maxField = 1;
  const restart = () => {
    room = new Evacuation(W, H, { exitWidth: width, density });
    start = room.remaining;
    left = [start];
    pause = 0;
    maxField = Math.max(1, ...Array.from(room.field).filter(Number.isFinite));
    status.textContent = `${start} people, door ${width} square${width > 1 ? 's' : ''} wide.`;
  };
  const draw = () => {
    const c = pal();
    const exits = new Set(room.exits);
    px.paint((i) => room.people[i] ? c.person : exits.has(i) ? c.exit : room.walls[i] ? c.wall : at(c.floor, room.field[i] / maxField));
  };
  onTheme(draw);
  restart();
  let frame = 0;
  const tick = () => {
    if (++frame % 2) return;
    if (room.remaining === 0) {
      if (pause === 0) {
        results.unshift(`door ${width}: ${room.generation} steps`);
        results.length = Math.min(results.length, 4);
        status.textContent = `Everyone out in ${room.generation} steps. Recent runs: ${results.join(' · ')}.`;
      }
      if (++pause > 90) restart();
      draw();
      return;
    }
    room.step();
    left.push(room.remaining);
    draw();
    if (frame % 6 === 0) drawChart(chart, [{ values: left, color: '--data-shu', label: 'people still inside', fill: true }], { yMin: 0, yMax: start, legend: true, xLabel: 'steps' });
  };
  const el = h('div', {}, px.canvas, chart, h('div.fig-controls', {},
    slider('Door width', 1, 10, 1, width, (v) => { width = v; restart(); }, (v) => `${v} square${v > 1 ? 's' : ''}`).el,
    slider('Crowd', 0.1, 0.6, 0.05, density, (v) => { density = v; restart(); }, (v) => `${Math.round(v * 100)}% of the floor`).el,
    h('button', { onclick: restart }, 'Evacuate again')), h('p.demo-hint', {}, status));
  return { el, tick, reset: restart };
}

// ---------------------------------------------------------------- Wavefront routing
export function wavefrontDemo(): Demo {
  const W = 61, H = 41;
  const px = new PixelCanvas(W, H);
  const start = W + 1, target = (H - 2) * W + (W - 2);
  let extra = 0.08;
  let walls = makeMaze(W, H, Math.random, extra);
  let dist = waveDistances(walls, W, H, start);
  let path: number[] | null = tracePath(dist, W, target);
  let t = 0, shown = 0, pause = 0;
  const maxD = () => Math.max(1, ...Array.from(dist));
  const status = h('span.readout', { 'aria-live': 'polite' });
  const pal = themed(() => {
    // Ripple bands that cycle back to their start colour, so the rings join up.
    const floor = rgb('--board'), a = mix(floor, rgb('--data-indigo'), 0.6), b = mix(floor, rgb('--data-pine'), 0.35);
    return { wall: rgb('--slate'), floor, wave: lut([a, b, a], 48), path: rgb('--data-shu'), ends: rgb('--data-shu') };
  });
  const solve = () => {
    dist = waveDistances(walls, W, H, start);
    path = tracePath(dist, W, target);
    t = 0; shown = 0; pause = 0;
    status.textContent = 'The wave spreads one square per step from the top-left corner.';
  };
  const newMaze = () => { walls = makeMaze(W, H, Math.random, extra); solve(); };
  const draw = () => {
    const c = pal();
    const onPath = new Set(path ? path.slice(0, shown) : []);
    px.paint((i): RGB => {
      if (i === start || i === target) return c.ends;
      if (walls[i]) return c.wall;
      if (onPath.has(i)) return c.path;
      const d = dist[i];
      // Bands of 24 steps, like the rings of a ripple.
      return d >= 0 && d <= t ? c.wave[(d % 24) * 2] : c.floor;
    });
  };
  onTheme(draw);
  solve();
  const tick = () => {
    const end = dist[target] >= 0 ? dist[target] : maxD();
    if (t < end) t = Math.min(end, t + 5);
    else if (path && shown < path.length) {
      shown = Math.min(path.length, shown + 4);
      if (shown === path.length) {
        const reached = dist.reduce((a, d) => a + (d >= 0 && d <= end ? 1 : 0), 0);
        status.textContent = `Shortest path: ${path.length - 1} steps. To be sure of it, the wave visited ${reached} squares.`;
      }
    } else if (!path && t >= end && pause === 0) { status.textContent = 'The target is walled off: the wave filled everything it could reach and stopped.'; pause = 1; }
    else if (++pause > 150) newMaze();
    draw();
  };
  // Click a square to add or remove a wall, then the wave runs again.
  px.canvas.addEventListener('click', (e) => {
    const r = px.canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * W), y = Math.floor(((e.clientY - r.top) / r.height) * H);
    if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1) return;
    const i = y * W + x;
    if (i === start || i === target) return;
    walls[i] = walls[i] ? 0 : 1;
    solve();
  });
  px.canvas.style.cursor = 'crosshair';
  const el = h('div', {}, px.canvas, h('div.fig-controls', {},
    slider('Extra openings', 0, 0.3, 0.01, extra, (v) => { extra = v; newMaze(); }, (v) => `${Math.round(v * 100)}%`).el,
    h('button', { onclick: newMaze }, 'New maze')), h('p.demo-hint', {}, 'Click a square to add or remove a wall. ', status));
  return { el, tick, reset: newMaze };
}
