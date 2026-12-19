/**
 * Materials for the 2D boards: a procedural kaya wood surface and lit stones.
 *
 * Both are drawn once into small offscreen canvases and reused, so a board of
 * a few thousand stones still costs one drawImage per stone. They are only
 * used on real canvases: the SVG exporter (Svg2D) keeps the flat paths, so an
 * exported tree stays small and editable.
 */
import { isDark, onTheme, parseColor, tok } from './theme';

type Ctx = CanvasRenderingContext2D;

const isCanvas = (ctx: Ctx): boolean =>
  typeof CanvasRenderingContext2D !== 'undefined' && ctx instanceof CanvasRenderingContext2D;

/** Device pixels per CSS pixel of the context's current transform. */
export function deviceScale(ctx: Ctx): number {
  if (!isCanvas(ctx)) return 1;
  const m = ctx.getTransform();
  return Math.max(0.5, Math.hypot(m.a, m.b));
}

function newCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

let woodCache: { key: string; tile: HTMLCanvasElement } | null = null;
let stoneCache = new Map<string, HTMLCanvasElement | null>();
onTheme(() => { woodCache = null; stoneCache = new Map(); });

/** A small deterministic hash, for repeatable grain. */
function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * One seamless tile of straight-grained kaya. Every term is periodic in the
 * tile, so the pattern repeats with no seam: grain lines run down the tile,
 * wander a little with depth, and thicken into darker late-wood streaks.
 */
const TILE = 384;
function woodTile(): HTMLCanvasElement | null {
  const base = tok('--board') || '#D9A957';
  const key = base + (isDark() ? 'd' : 'l');
  if (woodCache?.key === key) return woodCache.tile;
  const c = newCanvas(TILE, TILE);
  const ctx = c?.getContext('2d');
  if (!c || !ctx) return null;
  const [r0, g0, b0] = parseColor(base);
  const img = ctx.createImageData(TILE, TILE);
  const d = img.data;
  const TAU = Math.PI * 2;
  // A handful of streaks at fixed positions, each with its own width and depth.
  const streaks = Array.from({ length: 9 }, (_, i) => ({ x: hash(i + 1) * TILE, w: 0.8 + hash(i + 11) * 3, a: 0.018 + hash(i + 21) * 0.035 }));
  for (let y = 0; y < TILE; y++) {
    const v = y / TILE;
    for (let x = 0; x < TILE; x++) {
      const u = x / TILE;
      // The grain wanders sideways as it runs down the board.
      const warp = 2.6 * Math.sin(TAU * (v + 0.25 * Math.sin(TAU * u))) + 1.2 * Math.sin(TAU * (2 * v + u)) + 0.5 * Math.sin(TAU * (5 * v + 2 * u));
      const gx = x + warp;
      let k = 0;
      // Fine rings: many thin, faint lines.
      k += 0.011 * Math.sin((TAU * 29 * gx) / TILE) + 0.009 * Math.sin((TAU * 53 * gx) / TILE + 1.3) + 0.007 * Math.sin((TAU * 97 * gx) / TILE + 0.4);
      // Broad, slow changes of tone across the board.
      k += 0.022 * Math.sin((TAU * 3 * gx) / TILE + 0.9) + 0.012 * Math.sin(TAU * (2 * u + v));
      for (const s of streaks) {
        let dx = Math.abs(gx - s.x) % TILE;
        if (dx > TILE / 2) dx = TILE - dx;
        k -= s.a * Math.exp(-(dx * dx) / (s.w * s.w));
      }
      // A whisper of pore noise along the grain, never across it.
      k += (hash(Math.floor(gx * 1.7) * 7.3 + Math.floor(y / 6)) - 0.5) * 0.012;
      const i = (y * TILE + x) * 4;
      const f = 1 + k;
      d[i] = Math.min(255, r0 * f + (k > 0 ? k * 40 : 0));
      d[i + 1] = Math.min(255, g0 * f + (k > 0 ? k * 22 : 0));
      d[i + 2] = Math.min(255, b0 * (1 + k * 1.25));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  woodCache = { key, tile: c };
  return c;
}

/**
 * Fill a board rectangle with kaya: wood grain, then a soft light falling
 * from the top left (a lamp pool in Lamplight), then a thin bevel. Falls back
 * to the flat board colour where there is no real canvas (the SVG exporter).
 */
export function paintBoard(ctx: Ctx, x: number, y: number, w: number, h: number, opts: { bevel?: boolean; radius?: number } = {}): void {
  const tile = isCanvas(ctx) && w * h > 200 ? woodTile() : null;
  ctx.save();
  if (opts.radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, opts.radius);
    ctx.clip();
  }
  if (!tile) {
    ctx.fillStyle = tok('--board');
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    return;
  }
  const pat = ctx.createPattern(tile, 'repeat');
  if (pat) {
    // Grain at 1 CSS px per tile px, anchored to the board so it doesn't swim when the board moves.
    pat.setTransform(new DOMMatrix().translate(x, y).scale(Math.max(0.6, Math.min(1.4, Math.max(w, h) / 560))));
    ctx.fillStyle = pat;
  } else ctx.fillStyle = tok('--board');
  ctx.fillRect(x, y, w, h);
  const dark = isDark();
  if (dark) {
    // Lamplight: a warm pool from above, falling off to the corners.
    const g = ctx.createRadialGradient(x + w * 0.42, y + h * 0.35, 0, x + w * 0.5, y + h * 0.5, Math.hypot(w, h) * 0.62);
    g.addColorStop(0, 'rgba(255,214,150,0.16)');
    g.addColorStop(0.55, 'rgba(255,190,120,0.02)');
    g.addColorStop(1, 'rgba(10,5,0,0.30)');
    ctx.fillStyle = g;
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(255,248,230,0.20)');
    g.addColorStop(0.5, 'rgba(255,248,230,0)');
    g.addColorStop(1, 'rgba(70,40,5,0.10)');
    ctx.fillStyle = g;
  }
  ctx.fillRect(x, y, w, h);
  if (opts.bevel !== false && w > 40 && h > 40) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = dark ? 'rgba(255,220,170,0.12)' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(x + 0.5, y + h - 0.5); ctx.lineTo(x + 0.5, y + 0.5); ctx.lineTo(x + w - 0.5, y + 0.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,32,4,0.22)';
    ctx.beginPath(); ctx.moveTo(x + w - 0.5, y + 0.5); ctx.lineTo(x + w - 0.5, y + h - 0.5); ctx.lineTo(x + 0.5, y + h - 0.5); ctx.stroke();
  }
  ctx.restore();
}

/** Stones smaller than this many device px across are drawn flat; the shading wouldn't show. */
const SPRITE_MIN = 9;
/** Margin around the stone in the sprite, as a fraction of its radius, for the shadow. */
const PAD = 0.42;

/**
 * A lit stone of radius `r` device px: a body shaded
 * from the rim, a specular highlight up and to the left and, on a light
 * stone, the faint growth lines of clamshell. Returns null for colours with
 * transparency, which callers draw flat.
 */
function stoneSprite(color: string, r: number): HTMLCanvasElement | null {
  const key = `${color}|${r}`;
  if (stoneCache.has(key)) return stoneCache.get(key)!;
  let out: HTMLCanvasElement | null = null;
  const translucent = /rgba|hsla|transparent|#[0-9a-f]{8}\b|\/\s*0?\.\d/i.test(color);
  const size = Math.ceil(2 * r * (1 + PAD));
  const c = translucent ? null : newCanvas(size, size);
  const ctx = c?.getContext('2d');
  if (c && ctx) {
    const [R, G, B] = parseColor(color);
    const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
    const light = lum > 0.55;
    const cx = size / 2, cy = size / 2;
    const mix = (f: number, to = 255) => `rgb(${Math.round(R + (to - R) * f)},${Math.round(G + (to - G) * f)},${Math.round(B + (to - B) * f)})`;
    const body = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.4, r * 0.05, cx, cy, r);
    if (light) {
      body.addColorStop(0, mix(0.55));
      body.addColorStop(0.55, color);
      body.addColorStop(0.9, mix(0.13, 60));
      body.addColorStop(1, mix(0.24, 40));
    } else {
      body.addColorStop(0, mix(0.3));
      body.addColorStop(0.35, mix(0.06));
      body.addColorStop(0.85, color);
      body.addColorStop(1, mix(0.35, 0));
    }
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    if (light && r >= 7) {
      // Clamshell growth lines: faint arcs curving across the stone.
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = `rgba(${Math.round(R * 0.7)},${Math.round(G * 0.68)},${Math.round(B * 0.6)},0.10)`;
      ctx.lineWidth = Math.max(0.6, r * 0.045);
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(cx - r * 0.2, cy + r * 2.6, r * (1.9 + i * 0.24), Math.PI * 1.25, Math.PI * 1.75);
        ctx.stroke();
      }
      ctx.restore();
    }
    // The specular glint.
    const hl = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.42, 0, cx - r * 0.36, cy - r * 0.42, r * 0.55);
    hl.addColorStop(0, `rgba(255,255,255,${light ? 0.55 : 0.32})`);
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    out = c;
  }
  if (stoneCache.size > 400) stoneCache = new Map();
  stoneCache.set(key, out);
  return out;
}

/** The soft contact shadow under a stone of radius `r` device px, drawn before any stone so none falls on a neighbour. */
function shadowSprite(r: number): HTMLCanvasElement | null {
  const key = `shadow|${r}`;
  if (stoneCache.has(key)) return stoneCache.get(key)!;
  const size = Math.ceil(2 * r * (1 + PAD));
  const c = newCanvas(size, size);
  const ctx = c?.getContext('2d');
  if (c && ctx) {
    const cx = size / 2 + r * 0.1, cy = size / 2 + r * 0.2;
    const sh = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r * 1.25);
    sh.addColorStop(0, 'rgba(30,14,0,0.45)');
    sh.addColorStop(0.55, 'rgba(30,14,0,0.16)');
    sh.addColorStop(1, 'rgba(30,14,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, size, size);
  }
  stoneCache.set(key, c);
  return c;
}

/**
 * Draw stones of CSS radius `r` centred at the points in `centres` (x, y
 * pairs) as lit sprites. Returns false when the sprite path doesn't apply
 * (SVG export, tiny stones, translucent colours) so the caller draws flat.
 */
export function drawStones(ctx: Ctx, centres: number[], r: number, color: string, shadow: boolean): boolean {
  if (!isCanvas(ctx) || !centres.length) return false;
  const scale = deviceScale(ctx);
  const rd = Math.round(r * scale * 2) / 2;
  if (rd * 2 < SPRITE_MIN) return false;
  const sprite = stoneSprite(color, rd);
  if (!sprite) return false;
  const sz = sprite.width / scale, half = sz / 2;
  const sh = shadow ? shadowSprite(rd) : null;
  if (sh) for (let i = 0; i < centres.length; i += 2) ctx.drawImage(sh, centres[i] - half, centres[i + 1] - half, sz, sz);
  for (let i = 0; i < centres.length; i += 2) ctx.drawImage(sprite, centres[i] - half, centres[i + 1] - half, sz, sz);
  return true;
}

/** Fill a CSS colour or a token name; re-exported here so callers needn't import thumb.ts. */
export const tokenOr = (c: string): string => (c.startsWith('--') ? tok(c) : c);
