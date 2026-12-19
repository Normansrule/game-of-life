/**
 * Golly's Macrocell format (.mc): a Hashlife quadtree written out node by
 * node, so a pattern too big for any list of cells (a metapixel, a
 * quadrillion-generation breeder) still fits in a small file.
 *
 *   [M2] (Life Tree)          header
 *   #R B3/S23                 optional rule, #G generation, other # lines ignored
 *   $$..*$...*$.***$          node 1: an 8×8 leaf, rows split by $, * = alive
 *   4 1 0 0 1                 node 2: level 4 (16×16) built from nodes nw ne sw se
 *
 * Nodes are numbered from 1 in file order, 0 is an empty square and the last
 * node is the whole universe. Level-1 nodes with plain states ("1 0 1 1 0")
 * are accepted too.
 */
import { Hashlife, type HNode } from './hashlife';

export interface Macrocell {
  root: HNode;
  rule?: string;
  generation: number;
}

/** Parse a .mc file into nodes of `life` (which must use the file's rule). */
export function parseMacrocell(text: string, life: Hashlife): Macrocell {
  const lines = text.split(/\r?\n/);
  if (!/^\[M2\]/.test(lines[0] ?? '')) throw new Error('Not a Macrocell file: the first line should start with [M2]');
  const nodes: (HNode | null)[] = [null];
  let rule: string | undefined;
  let generation = 0;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line[0] === '#') {
      if (line[1] === 'R') rule = line.slice(2).trim();
      else if (line[1] === 'G') generation = Number(line.slice(2).trim()) || 0;
      continue;
    }
    if (/^[.*$]/.test(line)) {
      nodes.push(leaf(line, life));
      continue;
    }
    const parts = line.split(/\s+/).map(Number);
    if (parts.length !== 5 || parts.some((n) => !Number.isInteger(n) || n < 0)) throw new Error(`Line ${i + 1} is not a Macrocell node: "${line.slice(0, 40)}"`);
    const [k, ...kids] = parts;
    if (k === 1) {
      const [a, b, c, d] = kids.map((s) => (s ? life.on : life.off));
      nodes.push(life.join(a, b, c, d));
      continue;
    }
    if (k < 2) throw new Error(`Line ${i + 1}: level ${k} is too small`);
    const child = (n: number) => {
      if (n === 0) return life.empty(k - 1);
      const c = nodes[n];
      if (!c) throw new Error(`Line ${i + 1} refers to node ${n}, which comes later or does not exist`);
      if (c.k !== k - 1) throw new Error(`Line ${i + 1}: node ${n} is level ${c.k}, expected ${k - 1}`);
      return c;
    };
    nodes.push(life.join(child(kids[0]), child(kids[1]), child(kids[2]), child(kids[3])));
  }
  const root = nodes[nodes.length - 1];
  if (!root) throw new Error('The Macrocell file has no nodes');
  return { root, rule, generation };
}

/** An 8×8 leaf: rows split by $, . dead, * alive, trailing cells and rows left out. */
function leaf(line: string, life: Hashlife): HNode {
  const rows = line.split('$');
  const alive = (x: number, y: number) => rows[y]?.[x] === '*';
  const build = (k: number, x: number, y: number): HNode => {
    if (k === 0) return alive(x, y) ? life.on : life.off;
    const h = 2 ** (k - 1);
    return life.join(build(k - 1, x, y), build(k - 1, x + h, y), build(k - 1, x, y + h), build(k - 1, x + h, y + h));
  };
  return build(3, 0, 0);
}

/** Write the universe of `life` as a .mc file, sharing every repeated square. */
export function toMacrocell(life: Hashlife, rule = 'B3/S23'): string {
  let root = life.root;
  while (root.k < 3) root = life.expand(root);
  const ids = new Map<HNode, number>();
  const out: string[] = [];
  const write = (n: HNode): number => {
    if (n.pop === 0) return 0;
    const seen = ids.get(n);
    if (seen) return seen;
    let line: string;
    if (n.k === 3) {
      const rows: string[] = [];
      for (let y = 0; y < 8; y++) {
        let row = '';
        for (let x = 0; x < 8; x++) row += cellAt(n, x, y) ? '*' : '.';
        rows.push(row.replace(/\.+$/, ''));
      }
      line = rows.join('$').replace(/\$+$/, '') + '$';
    } else {
      line = `${n.k} ${write(n.nw!)} ${write(n.ne!)} ${write(n.sw!)} ${write(n.se!)}`;
    }
    out.push(line);
    ids.set(n, out.length);
    return out.length;
  };
  write(root);
  // An empty universe still needs one node.
  if (!out.length) out.push(`4 0 0 0 0`);
  return `[M2] (Life Tree)\n#R ${rule}\n${life.generation ? `#G ${life.generation}\n` : ''}${out.join('\n')}\n`;
}

function cellAt(n: HNode, x: number, y: number): boolean {
  while (n.k > 0) {
    const h = 2 ** (n.k - 1);
    const right = x >= h, down = y >= h;
    n = (down ? (right ? n.se : n.sw) : (right ? n.ne : n.nw))!;
    if (right) x -= h;
    if (down) y -= h;
  }
  return n.pop === 1;
}
