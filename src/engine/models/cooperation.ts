/**
 * The spatial prisoner's dilemma of Nowak and May (1992). Every square is a
 * cooperator or a defector. Each generation every square plays one round
 * against itself and its eight neighbours: two cooperators each score 1, a
 * defector meeting a cooperator scores the temptation b (more than 1), and
 * anything else scores 0. Then every square copies the strategy of the
 * highest scorer around it (itself included; ties keep its own).
 *
 * In a well-mixed crowd defectors always win, because they score more
 * against everyone. On a grid, cooperators in a cluster mostly meet each
 * other, and for b below about 1.8 those clusters hold their ground.
 */
export const COOPERATOR = 1, DEFECTOR = 0;

export class Cooperation {
  strategy: Uint8Array;
  /** The strategy each square had one generation ago, to colour switches. */
  previous: Uint8Array;
  readonly score: Float64Array;
  generation = 0;
  constructor(readonly n: number, public temptation: number, cooperators = 0.9, rng: () => number = Math.random) {
    this.strategy = new Uint8Array(n * n);
    for (let i = 0; i < this.strategy.length; i++) this.strategy[i] = rng() < cooperators ? COOPERATOR : DEFECTOR;
    this.previous = this.strategy.slice();
    this.score = new Float64Array(n * n);
  }

  private around(i: number, f: (j: number) => void): void {
    const n = this.n, x = i % n, y = (i / n) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) f(((y + dy + n) % n) * n + ((x + dx + n) % n));
  }

  step(): void {
    const s = this.strategy, sc = this.score, b = this.temptation;
    for (let i = 0; i < s.length; i++) {
      let c = 0;
      this.around(i, (j) => { c += s[j]; });
      // Cooperators score 1 per cooperator met; defectors score b per cooperator met.
      sc[i] = s[i] === COOPERATOR ? c : b * c;
    }
    const next = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) {
      let best = sc[i], pick = s[i];
      this.around(i, (j) => { if (sc[j] > best) { best = sc[j]; pick = s[j]; } });
      next[i] = pick;
    }
    this.previous = s;
    this.strategy = next;
    this.generation++;
  }

  cooperators(): number {
    let c = 0;
    for (const v of this.strategy) c += v;
    return c / this.strategy.length;
  }
}

/**
 * The same game in a well-mixed crowd, where everyone meets everyone: the
 * share of cooperators after one round of copying the better strategy. With
 * any temptation above 1 a defector out-scores a cooperator, so it is 0
 * whenever there is at least one defector.
 */
export function wellMixedCooperators(share: number, temptation: number): number {
  if (share >= 1) return 1;
  const coop = share * 1, defect = share * temptation;
  return coop >= defect ? share : 0;
}
