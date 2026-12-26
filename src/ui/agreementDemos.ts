/**
 * Three applications about agreement, each built on a small, tested model in
 * src/engine/models: fireflies that synchronise, Toom's rule keeping a bit
 * safe in noisy hardware, and the voter model of opinions with zealots.
 */
import { h, slider } from './dom';
import { drawChart } from './chart';
import { onTheme, rgb } from './theme';
import { type Demo, PixelCanvas, at, catGround, lut, mix, themed } from './demos';
import { Fireflies } from '../engine/models/fireflies';
import { type Vote, biasedNoise, share, voteStep } from '../engine/models/toom';
import { Voters } from '../engine/models/voter';

// ---------------------------------------------------------------- Fireflies
export function firefliesDemo(): Demo {
  const N = 72;
  const px = new PixelCanvas(N, N);
  let coupling = 0.02;
  let swarm = new Fireflies(N, coupling);
  const order: number[] = [];
  const glow = new Float32Array(N * N);
  const status = h('span.readout', { 'aria-live': 'off' });
  const chart = h('canvas.chart.small');
  // Dark ground in both modes: fireflies are seen at night.
  const pal = themed(() => {
    const night = mix(rgb('--slate'), [0, 0, 0], 0.35);
    return { glow: lut([night, mix(night, rgb('--data-ochre'), 0.5), rgb('--data-ochre'), mix(rgb('--data-ochre'), [255, 250, 220], 0.6)], 64) };
  });
  const draw = () => { const c = pal(); px.paint((i) => at(c.glow, glow[i])); };
  const drawOrder = () => drawChart(chart, [{ values: order, color: '--data-ochre', label: 'how much in step', fill: true }], { yMin: 0, yMax: 1, legend: true, xLabel: 'time' });
  const reset = () => { swarm = new Fireflies(N, coupling); order.length = 0; glow.fill(0); draw(); drawOrder(); };
  onTheme(() => { draw(); drawOrder(); });
  reset();
  let frame = 0;
  const tick = () => {
    swarm.coupling = coupling;
    swarm.step();
    for (let i = 0; i < glow.length; i++) glow[i] = swarm.flashed[i] ? 1 : glow[i] * 0.8;
    draw();
    if (++frame % 10 === 0) {
      order.push(swarm.order());
      if (order.length > 240) order.shift();
      drawOrder();
      const r = swarm.order();
      status.textContent = r > 0.95 ? `All ${N * N} flash together.` : r > 0.4 ? `Waves of flashes are merging: ${Math.round(r * 100)}% in step.` : `Flashing on their own: ${Math.round(r * 100)}% in step.`;
    }
  };
  const el = h('div', {}, px.canvas, chart, h('div.fig-controls', {},
    slider('How strongly a flash nudges neighbours', 0, 0.05, 0.001, coupling, (v) => { coupling = v; }, (v) => v.toFixed(3)).el,
    h('button', { onclick: reset }, 'Scatter them')), h('p.demo-hint', {}, status));
  return { el, tick, reset };
}

// ---------------------------------------------------------------- Toom's rule
export function toomDemo(): Demo {
  const N = 80;
  const left = new PixelCanvas(N, N), right = new PixelCanvas(N, N);
  let q = 0.04;
  let grids: Record<Vote, Uint8Array> = { toom: new Uint8Array(N * N).fill(1), symmetric: new Uint8Array(N * N).fill(1) };
  const kept: Record<Vote, number[]> = { toom: [], symmetric: [] };
  const status = h('span.readout', { 'aria-live': 'off' });
  const chart = h('canvas.chart.small');
  const pal = themed(() => ({ one: mix(rgb('--data-pine'), catGround(), 0.15), zero: mix(rgb('--data-shu'), catGround(), 0.1) }));
  const draw = () => {
    const c = pal();
    left.paint((i) => (grids.toom[i] ? c.one : c.zero));
    right.paint((i) => (grids.symmetric[i] ? c.one : c.zero));
  };
  const drawKept = () => drawChart(chart, [
    { values: kept.toom, color: '--data-pine', label: "Toom's rule" },
    { values: kept.symmetric, color: '--data-shu', label: 'symmetric vote' },
  ], { yMin: 0, yMax: 1, legend: true, xLabel: 'steps' });
  const reset = () => {
    grids = { toom: new Uint8Array(N * N).fill(1), symmetric: new Uint8Array(N * N).fill(1) };
    kept.toom.length = 0; kept.symmetric.length = 0;
    draw(); drawKept();
  };
  onTheme(() => { draw(); drawKept(); });
  reset();
  let frame = 0;
  const tick = () => {
    if (++frame % 2) return;
    for (const r of ['toom', 'symmetric'] as const) {
      biasedNoise(grids[r], q);
      grids[r] = voteStep(grids[r], N, r);
      kept[r].push(share(grids[r]));
      if (kept[r].length > 400) kept[r].shift();
    }
    draw();
    if (frame % 6 === 0) {
      drawKept();
      const a = Math.round(share(grids.toom) * 100), b = Math.round(share(grids.symmetric) * 100);
      status.textContent = `Still holding the 1: Toom ${a}%, symmetric ${b}%.`;
    }
  };
  const label = (t: string) => h('figcaption', {}, t);
  const el = h('div', {},
    h('div.twin', {}, h('figure', {}, left.canvas, label("Toom's rule: me, north, east")), h('figure', {}, right.canvas, label('Symmetric vote: me and four neighbours'))),
    chart, h('div.fig-controls', {},
      slider('Noise (only turns 1s into 0s)', 0, 0.1, 0.005, q, (v) => { q = v; }, (v) => `${(v * 100).toFixed(1)}% per step`).el,
      h('button', { onclick: reset }, 'Store the 1 again')), h('p.demo-hint', {}, 'Green holds the stored 1, red is an error. ', status));
  return { el, tick, reset };
}

// ---------------------------------------------------------------- Voter model
export function voterDemo(): Demo {
  const N = 100;
  const px = new PixelCanvas(N, N);
  let zealots = 0;
  let town = new Voters(N, zealots);
  const shares: number[] = [];
  const status = h('span.readout', { 'aria-live': 'off' });
  const chart = h('canvas.chart.small');
  const pal = themed(() => {
    const g = catGround(), a = rgb('--data-indigo'), b = rgb('--data-ochre');
    return { a: mix(a, g, 0.2), b: mix(b, g, 0.15), zealot: mix(a, [0, 0, 0], 0.35) };
  });
  const draw = () => { const c = pal(); px.paint((i) => (town.zealot[i] ? c.zealot : town.opinion[i] ? c.a : c.b)); };
  const drawShares = () => drawChart(chart, [{ values: shares, color: '--data-indigo', label: 'share holding the blue opinion', fill: true }], { yMin: 0, yMax: 1, legend: true, xLabel: 'rounds' });
  const reset = () => { town = new Voters(N, zealots); shares.length = 0; shares.push(town.share()); draw(); drawShares(); };
  onTheme(() => { draw(); drawShares(); });
  reset();
  let frame = 0;
  const tick = () => {
    if (++frame % 2) return;
    town.sweep();
    shares.push(town.share());
    if (shares.length > 400) shares.shift();
    draw();
    if (frame % 6 === 0) {
      drawShares();
      const s = town.share();
      status.textContent = s === 1 || s === 0 ? `Everyone agrees after ${town.sweeps} rounds.` : `Round ${town.sweeps}: ${Math.round(s * 100)}% blue.`;
    }
  };
  const el = h('div', {}, px.canvas, chart, h('div.fig-controls', {},
    slider('Blue zealots', 0, 0.05, 0.005, zealots, (v) => { zealots = v; reset(); }, (v) => `${(v * 100).toFixed(1)}% of people`).el,
    h('button', { onclick: reset }, 'Mix the town again')), h('p.demo-hint', {}, 'Dark blue squares are zealots, who never change their minds. ', status));
  return { el, tick, reset };
}
