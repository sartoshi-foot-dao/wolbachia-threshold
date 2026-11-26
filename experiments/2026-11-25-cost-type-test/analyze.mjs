// Summarize PLAN step 3 cost-type sweep into results.json with 2000-draw seed-paired bootstrap 95% CIs.
// Usage: node analyze.mjs raw.jsonl > results.json
import { readFileSync } from 'node:fs';

function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function logistic(xs, k, n) {
  let a = 0;
  let b = 0.5;
  for (let it = 0; it < 60; it++) {
    let g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
    for (let i = 0; i < xs.length; i++) {
      const p = 1 / (1 + Math.exp(-(a + b * xs[i])));
      const w = n[i] * p * (1 - p);
      const r = k[i] - n[i] * p;
      g0 += r;
      g1 += r * xs[i];
      h00 += w;
      h01 += w * xs[i];
      h11 += w * xs[i] * xs[i];
    }
    h00 += 1e-9;
    h11 += 1e-9;
    const det = h00 * h11 - h01 * h01;
    if (!(Math.abs(det) > 1e-12)) break;
    let da = (h11 * g0 - h01 * g1) / det;
    let db = (h00 * g1 - h01 * g0) / det;
    const m = Math.max(Math.abs(da), Math.abs(db));
    if (m > 2) {
      da *= 2 / m;
      db *= 2 / m;
    }
    a += da;
    b += db;
    if (m < 1e-9) break;
  }
  return { a, b, x50: -a / b };
}

function crossing(xs, k, n) {
  for (let i = 1; i < xs.length; i++) {
    const f0 = k[i - 1] / n[i - 1];
    const f1 = k[i] / n[i];
    if (f0 < 0.5 && f1 >= 0.5) return xs[i - 1] + ((0.5 - f0) / (f1 - f0)) * (xs[i] - xs[i - 1]);
  }
  return null;
}

const rows = process.argv
  .slice(2)
  .flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)));

const groups = new Map();
for (const r of rows) {
  const k = `${r.v} | ${r.sf}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(r);
}

const OFFS = [...new Set(rows.map((r) => r.off))].sort((a, b) => a - b);
const B = 2000;
const q = (a, p) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const r2 = (x) => (x === null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);

const out = { method: 'logistic + 2000 seed-paired bootstrap (see analyze.mjs)', offsets: OFFS, cells: {}, comparisons: {} };
const boots = {};

for (const [name, g] of groups) {
  const seeds = [...new Set(g.map((r) => r.seed))].sort((a, b) => a - b);
  const si = new Map(seeds.map((s, i) => [s, i]));
  const took = seeds.map(() => new Uint8Array(OFFS.length));
  const have = seeds.map(() => new Uint8Array(OFFS.length));
  let undecided = 0;
  for (const r of g) {
    const i = si.get(r.seed);
    const j = OFFS.indexOf(r.off);
    have[i][j] = 1;
    if (r.outcome === 'took over') took[i][j] = 1;
    if (r.outcome === 'undecided') undecided++;
  }
  const k = OFFS.map((_, j) => took.reduce((a, t) => a + t[j], 0));
  const n = OFFS.map((_, j) => have.reduce((a, t) => a + t[j], 0));
  const fit = logistic(OFFS, k, n);
  const und = OFFS.map((o) => g.filter((r) => r.off === o && r.outcome === 'undecided').length);
  const fitHi = logistic(OFFS, k.map((x, j) => x + und[j]), n);

  const rand = mulberry(54321);
  const bs = [];
  for (let b = 0; b < B; b++) {
    const kb = new Array(OFFS.length).fill(0);
    const nb = new Array(OFFS.length).fill(0);
    for (let s = 0; s < seeds.length; s++) {
      const i = (rand() * seeds.length) | 0;
      for (let j = 0; j < OFFS.length; j++) {
        kb[j] += took[i][j];
        nb[j] += have[i][j];
      }
    }
    bs.push(logistic(OFFS, kb, nb).x50);
  }
  boots[name] = bs;
  out.cells[name] = {
    runs: g.length,
    seeds: seeds.length,
    undecided,
    tippingPoint: r2(fit.x50),
    ci95: [r2(q(bs, 0.025)), r2(q(bs, 0.975))],
    tippingPointIfUndecidedTakeOver: r2(fitHi.x50),
    interpolatedCrossing: r2(crossing(OFFS, k, n)),
    tookOverByOffset: k,
    runsByOffset: n,
  };
}

const cmp = (a, b, label) => {
  if (!boots[a] || !boots[b]) return;
  const d = boots[a].map((x, i) => x - boots[b][i]);
  out.comparisons[label] = {
    estimate: r2(out.cells[a].tippingPoint - out.cells[b].tippingPoint),
    ci95: [r2(q(d, 0.025)), r2(q(d, 0.975))],
  };
};

for (const sf of [0.1, 0.25, 0.4]) {
  cmp(`egg (nearest) | ${sf}`, `emergence (nearest) | ${sf}`, `cost ${sf}: egg minus emergence (nearest)`);
  cmp(`egg (nearest) | ${sf}`, `adult-female (nearest) | ${sf}`, `cost ${sf}: egg minus adult-female (nearest)`);
  cmp(`emergence (nearest) | ${sf}`, `adult-female (nearest) | ${sf}`, `cost ${sf}: emergence minus adult-female (nearest)`);
  cmp(`adult-female (nearest) | ${sf}`, `adult-female (scattered) | ${sf}`, `cost ${sf}: adult-female nearest minus scattered`);
  cmp(`adult-both (nearest) | ${sf}`, `adult-female (nearest) | ${sf}`, `cost ${sf}: adult-both minus adult-female (nearest)`);
}

console.log(JSON.stringify(out, null, 2));
