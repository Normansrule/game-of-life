/**
 * Three applications about order appearing from local rules, each built on a
 * small, tested model in src/engine/models: the Ising magnet (phase
 * transitions), the spatial prisoner's dilemma (why cooperation survives) and
 * diffusion-limited aggregation (lightning, frost and dendrites).
 */
import { h, slider } from './dom';
import { drawChart } from './chart';
import { onTheme, rgb } from './theme';
import { type Demo, PixelCanvas, at, catGround, lut, mix, themed } from './demos';
import { ISING_TC, Ising } from '../engine/models/ising';
import { COOPERATOR, Cooperation } from '../engine/models/cooperation';
import { Aggregate, fractalDimension } from '../engine/models/dla';

// ---------------------------------------------------------------- Ising magnet
export function isingDemo(): Demo {
  const N = 100;
  const px = new PixelCanvas(N, N);
  let T = 2.0;
  let magnet = new Ising(N, T);
  const status = h('span.readout', { 'aria-live': 'off' });
  const chart = h('canvas.chart.small');
  // The magnetisation each temperature settles to, measured on a small grid a
  // few temperatures per frame, so the curve draws itself as you watch.
  const TS = Array.from({ length: 21 }, (_, k) => 1.4 + k * 0.1);
  const settled: number[] = [];
  const history: number[] = [];
  const pal = themed(() => ({ up: mix(rgb('--data-indigo'), catGround(), 0.1), down: mix(catGround(), rgb('--data-ochre'), 0.25) }));
  const draw = () => { const c = pal(); px.paint((i) => (magnet.spins[i] > 0 ? c.up : c.down)); };
  const drawCurve = () => drawChart(chart, [
    { values: settled, xs: TS.slice(0, settled.length), color: '--data-indigo', label: 'how magnetised it settles', dots: true, width: 1.5 },
    { values: [0, 1], xs: [ISING_TC, ISING_TC], color: '--muted', label: 'Tc ≈ 2.27', dash: [4, 3] },
  ], { yMin: 0, yMax: 1, xMin: TS[0], xMax: TS[TS.length - 1], legend: true, xLabel: 'temperature', marker: T });
  const reset = () => { magnet = new Ising(N, T); history.length = 0; draw(); };
  const melt = () => { magnet = new Ising(N, T, Math.random, 'up'); history.length = 0; draw(); };
  onTheme(() => { draw(); drawCurve(); });
  reset();
  let frame = 0;
  const tick = () => {
    if (settled.length < TS.length) {
      const m = new Ising(32, TS[settled.length], Math.random, 'up');
      let sum = 0;
      for (let k = 0; k < 400; k++) { m.sweep(); if (k >= 200) sum += Math.abs(m.magnetisation()); }
      settled.push(sum / 200);
      drawCurve();
    }
    magnet.sweep();
    const m = magnet.magnetisation();
    history.push(Math.abs(m));
    if (++frame % 10 === 0) {
      const state = T < ISING_TC - 0.15 ? 'below Tc: domains grow and merge' : T > ISING_TC + 0.15 ? 'above Tc: heat breaks up every domain' : 'close to Tc: patches of every size come and go';
      status.textContent = `Temperature ${T.toFixed(2)}, ${state}. Magnetisation ${Math.round(Math.abs(m) * 100)}%.`;
    }
    draw();
  };
  const el = h('div', {}, px.canvas, chart, h('div.fig-controls', {},
    slider('Temperature', 1, 4, 0.01, T, (v) => { T = v; magnet.temperature = v; drawCurve(); }, (v) => v.toFixed(2)).el,
    h('button', { onclick: reset }, 'Scramble the spins'),
    h('button', { onclick: melt }, 'Start fully magnetised')), h('p.demo-hint', {}, status));
  return { el, tick, reset };
}

// ---------------------------------------------------------------- Spatial prisoner's dilemma
export function cooperationDemo(): Demo {
  const N = 99;
  const px = new PixelCanvas(N, N);
  let b = 1.85;
  let game = new Cooperation(N, b);
  const share: number[] = [];
  const status = h('span.readout', { 'aria-live': 'off' });
  const chart = h('canvas.chart.small');
  // The classic four colours: kept cooperating, kept defecting, and the two switches.
  const pal = themed(() => {
    const g = catGround();
    return { coop: mix(rgb('--data-indigo'), g, 0.15), defect: mix(rgb('--data-shu'), g, 0.1), turnedD: mix(rgb('--data-ochre'), g, 0.1), turnedC: mix(rgb('--data-pine'), g, 0.1) };
  });
  const draw = () => {
    const c = pal(), s = game.strategy, p = game.previous;
    px.paint((i) => s[i] === COOPERATOR ? (p[i] === COOPERATOR ? c.coop : c.turnedC) : (p[i] === COOPERATOR ? c.turnedD : c.defect));
  };
  const drawShare = () => drawChart(chart, [{ values: share, color: '--data-indigo', label: 'share cooperating', fill: true }], { yMin: 0, yMax: 1, legend: true, xLabel: 'generations' });
  const reset = () => { game = new Cooperation(N, b); share.length = 0; share.push(game.cooperators()); draw(); drawShare(); };
  // Everyone cooperates except one defector in the middle: for b between 1.8 and 2 it grows a kaleidoscope.
  const oneDefector = () => {
    game = new Cooperation(N, b, 1);
    game.strategy[(N >> 1) * N + (N >> 1)] = 0;
    game.previous = game.strategy.slice();
    share.length = 0; share.push(game.cooperators());
    draw(); drawShare();
  };
  onTheme(() => { draw(); drawShare(); });
  reset();
  let frame = 0;
  const tick = () => {
    if (++frame % 6) return;
    game.temptation = b;
    game.step();
    share.push(game.cooperators());
    if (share.length > 300) share.shift();
    status.textContent = `Generation ${game.generation}: ${Math.round(game.cooperators() * 100)}% cooperate. In a crowd where everyone meets everyone, it would be 0%.`;
    draw();
    drawShare();
  };
  const el = h('div', {}, px.canvas, chart, h('div.fig-controls', {},
    slider('Temptation to defect, b', 1.05, 2.6, 0.05, b, (v) => { b = v; }, (v) => v.toFixed(2)).el,
    h('button', { onclick: reset }, 'Mix again'),
    h('button', { onclick: oneDefector }, 'One defector')), h('p.demo-hint', {}, 'Blue cooperated twice, red defected twice, gold just turned to defecting and green just turned to cooperating. ', status));
  return { el, tick, reset };
}

// ---------------------------------------------------------------- Diffusion-limited aggregation
export function dlaDemo(): Demo {
  const S = 161;
  const px = new PixelCanvas(S, S);
  let stick = 1;
  let crystal = new Aggregate(S, S, stick);
  let samples: Array<[number, number]> = [];
  let pause = 0;
  const status = h('span.readout', { 'aria-live': 'off' });
  // Colour by age, from the seed outwards, so the order of growth shows.
  const pal = themed(() => ({ ground: catGround(), age: lut([rgb('--data-indigo'), rgb('--data-pine'), rgb('--data-ochre'), rgb('--data-shu')], 128) }));
  const draw = () => {
    const c = pal(), top = Math.max(2, crystal.size);
    px.paint((i) => (crystal.grid[i] ? at(c.age, (crystal.order[i] - 1) / top) : c.ground));
  };
  const reset = () => { crystal = new Aggregate(S, S, stick); samples = []; pause = 0; draw(); };
  onTheme(draw);
  reset();
  const tick = () => {
    if (crystal.full) {
      if (pause === 0) {
        const d = fractalDimension(samples);
        status.textContent = `${crystal.size} particles reached a radius of ${crystal.radius}. Fractal dimension about ${d.toFixed(2)} (a line is 1, a filled disc is 2).`;
      }
      if (++pause > 240) reset();
      return;
    }
    // Add particles for a few milliseconds per frame, so slow, slippery runs stay smooth.
    const until = performance.now() + 8;
    while (performance.now() < until && crystal.add()) if (crystal.size >= 200 && crystal.size % 50 === 0) samples.push([crystal.gyration(), crystal.size]);
    status.textContent = `${crystal.size} particles stuck, radius ${crystal.radius}.`;
    draw();
  };
  const el = h('div', {}, px.canvas, h('div.fig-controls', {},
    slider('Stickiness', 0.02, 1, 0.01, stick, (v) => { stick = v; reset(); }, (v) => `${Math.round(v * 100)}%`).el,
    h('button', { onclick: reset }, 'Grow again')), h('p.demo-hint', {}, status));
  return { el, tick, reset };
}
