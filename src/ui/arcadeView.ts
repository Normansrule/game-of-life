/**
 * The arcade: questions about the rule against the clock, with three lives,
 * a streak multiplier and a record to beat. Questions come from
 * engine/arcade.ts; this file draws them, keeps time, and keeps the records.
 *
 * Keys: 1 to 4 (or A to D) answer, Enter or Space continues.
 */
import { type Question, type RunState, answer, dailySeed, makeQuestion, multiplier, newRun, shareLine, LIVES } from '../engine/arcade';
import { type Cell, evolveSparse } from '../engine/life';
import { badgeToast } from './celebrate';
import { burst } from './celebrate';
import { fitCanvas, h, toast } from './dom';
import { icon } from './icons';
import { freshBadges, loadArcade, saveArcade } from './progress';
import * as sfx from './sfx';
import { paintBoard } from './surface';
import { alpha, onTheme, reducedMotion, tok } from './theme';
import { CellPainter, drawBoardLines } from './thumb';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Draw a w × h board with stones, and a ring on `mark`. `shift` slides the view (for a ship flying away). */
function drawBoard(cv: HTMLCanvasElement, cells: Cell[], w: number, hh: number, mark?: Cell, glow = 0) {
  if (!cv.clientWidth) return;
  fitCanvas(cv);
  const ctx = cv.getContext('2d')!;
  const dpr = cv.width / cv.clientWidth;
  const W = cv.clientWidth, H = cv.clientHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const s = Math.min(W / w, H / hh);
  const ox = (W - w * s) / 2, oy = (H - hh * s) / 2;
  paintBoard(ctx, ox, oy, w * s, hh * s);
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, oy, w * s, hh * s); ctx.clip();
  drawBoardLines(ctx, w * s, hh * s, s, ox, oy);
  const p = new CellPainter(s);
  for (const [x, y] of cells) p.add(ox + x * s, oy + y * s);
  p.fill(ctx, '--slate');
  if (mark) {
    const cx = ox + (mark[0] + 0.5) * s, cy = oy + (mark[1] + 0.5) * s;
    ctx.strokeStyle = tok('--data-shu');
    ctx.lineWidth = Math.max(2.5, s * 0.11);
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.54, 0, Math.PI * 2); ctx.stroke();
    if (glow) {
      ctx.strokeStyle = alpha('--data-shu', 0.35 * glow);
      ctx.lineWidth = s * 0.2;
      ctx.beginPath(); ctx.arc(cx, cy, s * (0.6 + 0.12 * (1 - glow)), 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

export function createArcade(onRecord: () => void) {
  const el = h('section.arcade', { 'aria-label': 'Arcade' });
  let run: RunState = newRun();
  let seed = 1;
  let daily = false;
  let q: Question | null = null;
  let marks: boolean[] = [];
  let timeLeft = 0, raf = 0, lastTick = 0, answered = false, active = false;
  let anim = 0;
  let redraw: () => void = () => {};

  const hud = h('div.arcade-hud');
  const timer = h('div.arcade-timer', { role: 'presentation' }, h('i'));
  const prompt = h('h2.arcade-prompt', { 'aria-live': 'polite' });
  const boardCv = h('canvas.arcade-board', { role: 'img' });
  const options = h('div.arcade-options');
  const feedback = h('div.arcade-feedback', { 'aria-live': 'polite' });
  const play = h('div.arcade-play', {}, hud, timer, h('div.arcade-card', {}, prompt, boardCv, options, feedback));

  function paintHud(pop = false) {
    const m = multiplier(run.streak);
    hud.replaceChildren(
      h('div.arcade-score', {}, h('small', {}, daily ? `Today's run` : 'Score'), h(`b${pop ? '.bump' : ''}` as 'b', {}, run.score.toLocaleString('en-GB'))),
      h(`div.arcade-mult.x${m}`, { title: 'Three right in a row raises the multiplier' }, `×${m}`),
      h('div.arcade-streak', {}, h('small', {}, 'Streak'), h('b', {}, String(run.streak))),
      h('div.arcade-lives', { role: 'img', 'aria-label': `${run.lives} of ${LIVES} lives left` }, ...Array.from({ length: LIVES }, (_, i) => h(`i${i < run.lives ? '.on' : ''}`))));
  }

  function intro() {
    stopClock();
    const rec = loadArcade();
    el.replaceChildren(h('div.arcade-intro', {},
      h('div.arcade-intro-art', { 'aria-hidden': 'true' }, ...Array.from({ length: 5 }, (_, i) => h(`i.s${i}`))),
      h('h2', {}, 'Arcade'),
      h('p', {}, 'How fast can you read the rule? Pick the next generation, say whether a stone lives, count, and call where a pattern ends up. Three right in a row raises your multiplier, up to five times. Three misses and the run is over.'),
      h('dl.arcade-records', {},
        h('div', {}, h('dt', {}, 'Best score'), h('dd', {}, rec.best.toLocaleString('en-GB'))),
        h('div', {}, h('dt', {}, 'Best streak'), h('dd', {}, String(rec.bestStreak))),
        h('div', {}, h('dt', {}, 'Runs'), h('dd', {}, String(rec.games)))),
      h('div.actions', {},
        h('button.primary.big', { onclick: () => start(false) }, icon('play'), 'Start a run'),
        h('button.big', { onclick: () => start(true) }, icon('dice'), `Today's run`)),
      h('p.small.dim', {}, 'Keys: 1 to 4 answer, Enter goes on. Today’s run asks everyone the same questions.')));
  }

  function start(isDaily: boolean) {
    daily = isDaily;
    seed = isDaily ? dailySeed(today()) : (Math.random() * 2 ** 31) >>> 0;
    run = newRun();
    marks = [];
    el.replaceChildren(play);
    paintHud();
    ask();
    // Bring the whole question into view: score, clock, board and answers.
    const top = el.getBoundingClientRect().top + window.scrollY - 64;
    if (Math.abs(window.scrollY - top) > 8) window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function ask() {
    cancelAnimationFrame(anim);
    q = makeQuestion(seed, run.round);
    answered = false;
    const qq = q;
    prompt.textContent = qq.prompt;
    play.dataset.kind = qq.kind;
    feedback.replaceChildren();
    boardCv.setAttribute('aria-label', `A board of ${qq.w} by ${qq.h} points with ${qq.board.length} stones`);
    const keys = '1234';
    options.className = `arcade-options ${qq.kind === 'next' ? 'thumbs' : 'words'} n${qq.options.length}`;
    options.replaceChildren(...qq.options.map((o, i) => {
      const b = h('button.arcade-option', { onclick: () => choose(i), 'data-i': String(i) }, h('kbd', {}, keys[i]));
      if (o.cells) {
        const cv = h('canvas.arcade-thumb', { 'aria-hidden': 'true' });
        b.append(cv, h('span.sr', {}, o.label));
        b.setAttribute('aria-label', `${o.label}: ${o.cells.length} stones`);
      } else b.append(h('span', {}, o.label));
      return b;
    }));
    redraw = () => {
      drawBoard(boardCv, qq.board, qq.w, qq.h, qq.mark);
      options.querySelectorAll<HTMLCanvasElement>('canvas').forEach((cv, i) => drawBoard(cv, qq.options[i].cells!, qq.w, qq.h));
    };
    requestAnimationFrame(redraw);
    // The ringed point pulses once so it is easy to find.
    if (qq.mark && !reducedMotion()) {
      const t0 = performance.now();
      const pulse = (now: number) => {
        const t = (now - t0) / 700;
        if (t > 1 || answered) { drawBoard(boardCv, qq.board, qq.w, qq.h, qq.mark); return; }
        drawBoard(boardCv, qq.board, qq.w, qq.h, qq.mark, 1 - t);
        anim = requestAnimationFrame(pulse);
      };
      anim = requestAnimationFrame(pulse);
    }
    timeLeft = qq.time;
    lastTick = Math.ceil(timeLeft);
    startClock();
  }

  let clockPrev = 0;
  function startClock() {
    cancelAnimationFrame(raf);
    clockPrev = performance.now();
    const bar = timer.firstElementChild as HTMLElement;
    const loop = (now: number) => {
      if (!q || answered) return;
      if (!document.hidden && active) timeLeft -= (now - clockPrev) / 1000;
      clockPrev = now;
      const f = Math.max(0, timeLeft / q.time);
      bar.style.transform = `scaleX(${f})`;
      timer.classList.toggle('low', f < 0.3);
      if (timeLeft <= 3 && Math.ceil(timeLeft) < lastTick) { lastTick = Math.ceil(timeLeft); if (timeLeft > 0) sfx.tick(); }
      if (timeLeft <= 0) { choose(-1); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  function stopClock() { cancelAnimationFrame(raf); }

  function choose(i: number) {
    if (!q || answered || run.over) return;
    answered = true;
    stopClock();
    const qq = q;
    const ok = i === qq.answer;
    const r = answer(run, ok, Math.max(0, timeLeft), qq.time);
    run = r.state;
    marks.push(ok);
    const btns = [...options.querySelectorAll<HTMLButtonElement>('button')];
    btns.forEach((b, j) => { b.disabled = true; b.classList.toggle('right', j === qq.answer); b.classList.toggle('wrong', j === i && !ok); });
    paintHud(ok);
    if (ok) {
      sfx.correct(run.streak);
      feedback.className = 'arcade-feedback ok';
      feedback.replaceChildren(h('b.arcade-points', {}, `+${r.points}`), h('span', {}, qq.explain));
      if (run.streak > 0 && run.streak % 3 === 0 && run.streak <= 12) {
        const rect = hud.getBoundingClientRect();
        burst(24, { x: rect.left + rect.width / 2, y: rect.top + 20 });
      }
    } else {
      sfx.thud();
      play.classList.remove('shake');
      void play.offsetWidth;
      play.classList.add('shake');
      feedback.className = 'arcade-feedback bad';
      feedback.replaceChildren(h('b', {}, i < 0 ? 'Out of time.' : 'Not that one.'), h('span', {}, qq.explain));
    }
    // A fate is shown by running the pattern, so the answer is seen as well as told.
    if (qq.kind === 'fate') runOut(qq);
    if (run.over) { setTimeout(end, 1400); return; }
    const go = h('button.primary', { onclick: () => ask() }, 'Next', icon('arrow'));
    feedback.append(go);
    if (ok && qq.kind !== 'fate') { setTimeout(() => { if (answered && q === qq && active) ask(); }, 1100); }
    else go.focus({ preventScroll: true });
  }

  function runOut(qq: Question) {
    cancelAnimationFrame(anim);
    let cells = qq.board, g = 0, last = performance.now();
    const step = (now: number) => {
      if (q !== qq) return;
      if (now - last > 90) {
        last = now;
        cells = evolveSparse(cells, 1);
        g++;
        drawBoard(boardCv, cells, qq.w, qq.h);
      }
      if (g < 48 && cells.length) anim = requestAnimationFrame(step);
    };
    if (!reducedMotion()) anim = requestAnimationFrame(step);
  }

  function end() {
    const rec = loadArcade();
    const isBest = run.score > rec.best;
    saveArcade({ best: Math.max(rec.best, run.score), bestStreak: Math.max(rec.bestStreak, run.best), games: rec.games + 1, answered: rec.answered + run.right + run.wrong });
    onRecord();
    if (isBest && run.score > 0) { sfx.fanfare(); burst(120); } else sfx.chime(3);
    const acc = run.right + run.wrong ? Math.round((100 * run.right) / (run.right + run.wrong)) : 0;
    const line = shareLine(run, marks) + (daily ? `\nToday's run, ${today()}` : '');
    el.replaceChildren(h('div.arcade-end', {},
      h('p.win-kicker', {}, isBest && run.score > 0 ? 'New best score' : 'Run over'),
      h('h2', {}, run.score.toLocaleString('en-GB'), h('small', {}, ' points')),
      h('div.arcade-marks', { 'aria-label': `${run.right} right, ${run.wrong} wrong` }, ...marks.map((m) => h(`i${m ? '.on' : ''}`))),
      h('dl.arcade-records', {},
        h('div', {}, h('dt', {}, 'Right'), h('dd', {}, String(run.right))),
        h('div', {}, h('dt', {}, 'Accuracy'), h('dd', {}, `${acc}%`)),
        h('div', {}, h('dt', {}, 'Best streak'), h('dd', {}, String(run.best))),
        h('div', {}, h('dt', {}, 'Record'), h('dd', {}, Math.max(rec.best, run.score).toLocaleString('en-GB')))),
      h('div.actions', {},
        h('button.primary.big', { onclick: () => start(daily) }, icon('reset'), 'Play again'),
        h('button.big', { onclick: () => { void navigator.clipboard?.writeText(line).then(() => toast('Result copied'), () => toast(line)); } }, icon('link'), 'Copy result'),
        h('button.big', { onclick: () => intro() }, 'Done'))));
    (el.querySelector('button.primary') as HTMLElement | null)?.focus({ preventScroll: true });
    const top = el.getBoundingClientRect().top + window.scrollY - 64;
    window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
    for (const b of freshBadges()) setTimeout(() => badgeToast(b), 900);
  }

  document.addEventListener('keydown', (e) => {
    if (!active || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, dialog')) return;
    if (q && !answered && !run.over && el.contains(play)) {
      const i = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase());
      if (i >= 0 && i < q.options.length) { e.preventDefault(); choose(i); }
    }
  });

  window.addEventListener('resize', () => active && redraw());
  onTheme(() => active && redraw());
  intro();

  return {
    el,
    activate() { active = true; clockPrev = performance.now(); requestAnimationFrame(redraw); },
    deactivate() { active = false; },
  };
}
