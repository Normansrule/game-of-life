import type { Cell } from '../engine/life';
import { LineageRun } from '../engine/lineage';
import { getPattern, patternCells } from '../engine/patterns';
import { STONE_LIMIT, SpacetimeRenderer, type SpacetimeColors, lookAt, multiply, perspective } from '../render/spacetime';
import { fitCanvas, fmt, h, select, slider, toggle } from './dom';
import { on } from './bus';
import { isDark, onTheme, rgb } from './theme';

/**
 * The 3D palette from the design tokens. By day the history is built of slate
 * stones capped with a layer of white ones. In Lamplight the board is dimmed
 * toward the ground, and slate on a dim board is mud, so the stones swap:
 * the history is white and the present is the slate cap.
 */
function spaceColors(): SpacetimeColors {
  const dark = isDark();
  const board = rgb('--board');
  const ground = rgb('--ground');
  const bg = dark ? (board.map((v, i) => Math.round(v + (ground[i] - v) * 0.45)) as SpacetimeColors['bg']) : board;
  const [body, cap] = dark ? ['--shell', '--slate'] : ['--slate', '--shell'];
  return {
    bg,
    board,
    slate: rgb(body),
    shell: rgb(cap),
    cats: [body, '--data-pine', '--data-shu', '--data-indigo', '--data-ochre', '--data-plum'].map(rgb),
  };
}

const SEEDS = ['gosper', 'rpentomino', 'acorn', 'piheptomino', 'pulsar', 'pentadecathlon', 'glider', 'lwss', 'copperhead', 'switchengine', 'diehard'];

export function createSpacetimeView(root: HTMLElement) {
  let seedCells: Cell[] = patternCells('gosper');
  let gens = 150;
  let reveal = 0;
  let tMax = 1;
  let playing = true;
  let autoRotate = true;
  let colorMode = 0;
  let layerGap = 0.5;
  let shape: 'stones' | 'cubes' = 'stones';
  let active = false;
  let renderer: SpacetimeRenderer | null = null;
  let extent = 40;
  const cam = { yaw: 0.8, pitch: 0.7, dist: 120 };
  // Until you zoom, the camera dollies back as the tower grows, so it always fills the view.
  // The vertical field of view is 0.8 rad, so a tower of height H fits at about 1.2H away
  // seen side on. Looking down at it, the top layers are nearer and larger, so allow 2.2H.
  let userZoomed = false;
  const fitDist = (height: number) => Math.max(extent * 1.2, height * layerGap * 2.2) + 15;
  let instanceCount = 0;

  const canvas = h('canvas.space-canvas');
  const countEl = h('span.readout');
  const genEl = h('span.readout');
  const scrub = h('input.scrub', { type: 'range', min: 0, max: 150, value: 0, step: 1, 'aria-label': 'Generation' }) as HTMLInputElement;
  scrub.addEventListener('input', () => {
    reveal = +scrub.value;
    playing = false;
  });
  const patternSel = select(
    [...SEEDS.map((id) => ({ value: id, label: getPattern(id)!.name })), { value: 'custom', label: 'From the simulator' }],
    'gosper',
    (v) => {
      if (v === 'custom') return;
      seedCells = patternCells(v);
      build();
    },
  );
  patternSel.setAttribute('aria-label', 'Starting pattern');
  const controls = h(
    'div.controls',
    {},
    h('label', {}, 'Pattern ', patternSel),
    h('label', {}, 'Generations ', select(['60', '150', '300', '500'].map((v) => ({ value: v, label: v })), '150', (v) => { gens = +v; build(); })),
    h('label', {}, 'Colour ', select([{ value: '0', label: 'by time' }, { value: '1', label: 'by object' }], '0', (v) => (colorMode = +v))),
    h('label', {}, 'Shape ', select([{ value: 'stones', label: 'Stones' }, { value: 'cubes', label: 'Cubes' }], 'stones', (v) => { shape = v as typeof shape; label(); })),
    h('button', { onclick: () => { reveal = 0; playing = true; } }, 'Replay'),
    toggle('Auto-rotate', true, (v) => (autoRotate = v)).el,
    h('div.space-slider', {}, slider('Layer spacing', 0.3, 3, 0.1, layerGap, (v) => (layerGap = v), (v) => v.toFixed(1)).el),
  );
  const footer = h('div.space-footer', {}, scrub, genEl, countEl);
  const wrap = h('div.tree-wrap', {}, canvas, h('div.tree-help', {}, 'Drag to orbit · scroll to zoom · time runs upward'));
  root.append(h('div.spacetime', {}, controls, wrap, footer));

  function build() {
    const run = new LineageRun(seedCells, { maxGen: gens, size: 384 });
    run.advance(gens + 1);
    const r = run.result();
    const N = r.size;
    let x0 = N, x1 = 0, y0 = N, y1 = 0, total = 0;
    for (const f of r.frames) {
      total += f.cells.length;
      for (const c of f.cells) {
        const x = c % N, y = (c - x) / N;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const data = new Float32Array(total * 4);
    let k = 0;
    r.frames.forEach((f, t) => {
      for (let i = 0; i < f.cells.length; i++) {
        const c = f.cells[i];
        const x = c % N, y = (c - x) / N;
        data[k++] = x - cx;
        data[k++] = t;
        data[k++] = y - cy;
        data[k++] = (f.seg[i] * 0.618034) % 1;
      }
    });
    instanceCount = total;
    tMax = r.frames.length - 1;
    extent = Math.max(x1 - x0, y1 - y0, 10);
    userZoomed = false;
    cam.dist = fitDist(tMax * 0.35);
    scrub.max = String(tMax);
    reveal = 0;
    playing = true;
    renderer?.setInstances(data);
    label();
  }

  /** The count, and a note when a history is too big to draw as stones. */
  function label() {
    const tooMany = shape === 'stones' && instanceCount > STONE_LIMIT;
    countEl.textContent = `${fmt(instanceCount)} stones${tooMany ? ', drawn as cubes because there are so many' : ''}`;
  }

  let drag: { x: number; y: number; yaw: number; pitch: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    cam.yaw = drag.yaw - (e.clientX - drag.x) * 0.006;
    cam.pitch = Math.max(-1.45, Math.min(1.45, drag.pitch + (e.clientY - drag.y) * 0.006));
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    userZoomed = true;
    cam.dist = Math.max(10, Math.min(3000, cam.dist * Math.exp(e.deltaY * 0.0012)));
  }, { passive: false });

  let last = performance.now();
  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!active || !renderer) return;
    if (playing) {
      reveal = Math.min(tMax, reveal + dt * Math.max(20, tMax / 6));
      if (reveal >= tMax) playing = false;
      scrub.value = String(Math.floor(reveal));
    }
    if (autoRotate && !drag) cam.yaw += dt * 0.15;
    if (!userZoomed) cam.dist += (fitDist(Math.max(reveal, tMax * 0.35)) - cam.dist) * Math.min(1, dt * 4);
    fitCanvas(canvas);
    const midY = (Math.min(reveal, tMax) * layerGap) / 2;
    const eye = [
      Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
      midY + Math.sin(cam.pitch) * cam.dist,
      Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
    ];
    const proj = perspective(0.8, canvas.width / Math.max(1, canvas.height), 0.5, cam.dist * 4 + 500);
    const viewM = lookAt(eye, [0, midY, 0], [0, 1, 0]);
    renderer.draw(multiply(proj, viewM), { reveal, tMax, layerGap, fogFar: cam.dist * 2.2 + extent, colorMode, stones: shape === 'stones', eye });
    genEl.textContent = `Generation ${Math.floor(reveal)} of ${tMax}`;
  }
  requestAnimationFrame(frame);

  onTheme(() => renderer?.setColors(spaceColors()));

  on('space:load', ({ cells }) => {
    seedCells = cells;
    patternSel.value = 'custom';
    if (renderer) build();
  });

  return {
    activate() {
      active = true;
      if (!renderer) {
        try {
          renderer = new SpacetimeRenderer(canvas, spaceColors());
          build();
        } catch (e) {
          wrap.append(
            h('div.state.center.error', {},
              h('h3', {}, "The 3D view can't start"),
              h('p', {}, `This browser couldn't open a WebGL2 canvas (${(e as Error).message}). Try a recent Chrome, Firefox or Safari, or turn on hardware acceleration in your browser settings.`),
            ),
          );
        }
      }
    },
    deactivate() {
      active = false;
    },
  };
}
