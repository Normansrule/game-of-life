/**
 * Celebrations: a burst of Go stones that tumble and fall across the page,
 * and a win card whose stars pop in one at a time.
 *
 * The burst is one fixed canvas above the page that removes itself when the
 * last stone has fallen out of sight. With reduced motion there is no burst,
 * and the stars on the card appear all at once.
 */
import type { Badge } from '../engine/badges';
import { h } from './dom';
import { icon } from './icons';
import * as sfx from './sfx';
import { drawStones } from './surface';
import { reducedMotion, tok } from './theme';

interface Bit { x: number; y: number; vx: number; vy: number; r: number; spin: number; phase: number; color: string }

/** Throw `count` stones up from the point (x, y) in CSS px (the centre of the window by default). */
export function burst(count = 90, at?: { x: number; y: number }) {
  if (reducedMotion() || typeof document === 'undefined') return;
  const cv = h('canvas.burst', { 'aria-hidden': 'true', popover: 'manual' });
  document.body.append(cv);
  // As a popover the burst joins the top layer, so stones fly over an open win card too.
  try { (cv as HTMLCanvasElement & { showPopover?: () => void }).showPopover?.(); } catch { /* not supported: stays under dialogs */ }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const ctx = cv.getContext('2d');
  if (!ctx) { cv.remove(); return; }
  const ox = at?.x ?? W / 2, oy = at?.y ?? H * 0.45;
  const colors = [tok('--slate'), tok('--shell'), '#E0B24A'];
  const bits: Bit[] = Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
    const v = 520 + Math.random() * 720;
    return {
      x: ox + (Math.random() - 0.5) * 40, y: oy + (Math.random() - 0.5) * 20,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 5 + Math.random() * 8, spin: 4 + Math.random() * 10, phase: Math.random() * Math.PI * 2,
      color: colors[i % 11 === 0 ? 2 : i % 2],
    };
  });
  let last = performance.now();
  const t0 = last;
  const frame = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    let alive = 0;
    for (const b of bits) {
      b.vy += 1500 * dt;
      b.vx *= 1 - 0.9 * dt;
      b.vy *= 1 - 0.25 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.phase += b.spin * dt;
      if (b.y - b.r > H) continue;
      alive++;
      // Tumbling: the stone turns edge-on and back, like a coin.
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(Math.max(0.18, Math.abs(Math.cos(b.phase))), 1);
      if (!drawStones(ctx, [0, 0], b.r, b.color, false)) {
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (alive && now - t0 < 5000) requestAnimationFrame(frame);
    else cv.remove();
  };
  requestAnimationFrame(frame);
}

export interface WinAction { label: string; primary?: boolean; icon?: Parameters<typeof icon>[0]; run: () => void }

export interface WinCard {
  kind: 'level' | 'chapter' | 'campaign';
  title: string;
  message: string;
  stars: number;
  of?: number;
  badges?: Badge[];
  actions: WinAction[];
}

/** A small round badge, drawn as a stone with its glyph. */
export function badgeStone(b: Badge, earned = true) {
  return h(`span.badge-stone.${b.tone}${earned ? '' : '.unearned'}`, { 'aria-hidden': 'true' }, b.glyph);
}

let open: HTMLDialogElement | null = null;

/** Show the win card. Closing it (Escape, a click outside, or any action) removes it. */
export function winCard(w: WinCard): HTMLDialogElement {
  open?.close();
  const of = w.of ?? 3;
  const stars = Array.from({ length: of }, () => h('i'));
  const close = () => d.close();
  const buttons = w.actions.map((a) => h(`button${a.primary ? '.primary' : ''}` as 'button', { onclick: () => { close(); a.run(); } }, a.label, a.icon ? icon(a.icon) : ''));
  const d = h(`dialog.win-card.${w.kind}`, { 'aria-labelledby': 'win-title' },
    h('div.win-glow', { 'aria-hidden': 'true' }),
    h('p.win-kicker', {}, w.kind === 'level' ? 'Level complete' : w.kind === 'chapter' ? 'Chapter complete' : 'Campaign complete'),
    h('h2#win-title', {}, w.title),
    h('div.win-stars', { role: 'img', 'aria-label': `${w.stars} of ${of} stars` }, ...stars),
    h('p.win-message', {}, w.message),
    w.badges?.length ? h('div.win-badges', {},
      h('p.win-kicker', {}, w.badges.length === 1 ? 'New badge' : 'New badges'),
      h('ul', {}, ...w.badges.map((b) => h('li', {}, badgeStone(b), h('span', {}, h('b', {}, b.name), h('small', {}, b.how)))))) : '',
    h('div.win-actions', {}, ...buttons));
  d.addEventListener('click', (e) => { if (e.target === d) close(); });
  d.addEventListener('close', () => { d.remove(); if (open === d) open = null; });
  document.body.append(d);
  open = d;
  d.showModal();
  (buttons.find((_, i) => w.actions[i].primary) ?? buttons[0])?.focus();

  const big = w.kind !== 'level';
  if (big) sfx.fanfare();
  const rect = d.getBoundingClientRect();
  burst(big ? 160 : 70, { x: rect.left + rect.width / 2, y: rect.top + 40 });
  if (reducedMotion()) stars.forEach((s, i) => i < w.stars && s.classList.add('on'));
  else stars.forEach((s, i) => {
    if (i >= w.stars) return;
    setTimeout(() => { s.classList.add('on', 'pop'); if (!big) sfx.star(i); }, 260 + i * 300);
  });
  return d;
}

/** A small card in the corner for a badge earned outside the win card (in the arcade, say). */
export function badgeToast(b: Badge) {
  const t = h('div.badge-toast', { role: 'status' }, badgeStone(b), h('span', {}, h('small', {}, 'New badge'), h('b', {}, b.name)));
  document.body.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  sfx.star(3);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 500); }, 3200);
}
