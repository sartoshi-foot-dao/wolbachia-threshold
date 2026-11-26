// PLAN step 3: Cost-type experiment — identical well-mixed formula threshold reached via:
//   1. egg: pre-crowding fecundity cost (E ~ Poisson(eggs * (1 - sf)))
//   2. emergence: post-crowding pupal survival cost (full clutch occupies container, ei ~ Binom(v, sv*(1 - sf)))
//   3. adult-female: daily survival s_i < 0.9 on infected females only, matched for exact lifetime clutches
//   4. adult-both: daily survival s_i < 0.9 on both infected females and infected males
// Tested under BOTH 'nearest' (default container crowding) and 'scattered' (well-mixed container control).
//
// Usage: node run.mjs [seeds=100] > raw.jsonl

import { readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

export function solveAdultSurvival(sf, sw = 0.9) {
  const R = (1 - sf) * (sw * sw) / (1 - sw);
  return (-R + Math.sqrt(R * R + 4 * R)) / 2;
}

export const COSTS = [0.1, 0.25, 0.4];
export const VARIANTS = [];
for (const layout of ['nearest', 'scattered']) {
  for (const mode of ['egg', 'emergence', 'adult-female', 'adult-both']) {
    VARIANTS.push(`${mode} (${layout})`);
  }
}

function loadEngine(html, mode, layout) {
  let src = html.slice(html.indexOf('function mulberry'), html.indexOf('const $=id=>'));
  const patch = (a, b) => {
    if (!src.includes(a)) throw new Error('Could not patch: ' + a);
    src = src.replace(a, b);
  };
  if (layout === 'scattered') {
    const nearest = 'const s=this.sites[this.near[(this.x[i]/25|0)+(this.y[i]/25|0)*this.lw]]';
    patch(nearest, 'const s=this.sites[this.rand()*this.sites.length|0]');
    patch(
      's.w[d]+=U;s.i[d]+=I;s.L+=U+I;',
      'for(let k=0;k<U;k++){const q=this.sites[this.rand()*this.sites.length|0];q.w[d]++;q.L++}' +
        'for(let k=0;k<I;k++){const q=this.sites[this.rand()*this.sites.length|0];q.i[d]++;q.L++}'
    );
  }
  if (mode === 'emergence') {
    patch(
      'E=this.pois(this.eggs*(fi?1-this.sf:1));',
      'E=this.pois(this.eggs);'
    );
    patch(
      'const sv=1/(1+s.L/s.K),ew=this.binom(w,sv),ei=this.binom(v,sv);',
      'const sv=1/(1+s.L/s.K),ew=this.binom(w,sv),ei=this.binom(v,sv*(1-this.sf));'
    );
  } else if (mode === 'adult-female') {
    patch(
      'E=this.pois(this.eggs*(fi?1-this.sf:1));',
      'E=this.pois(this.eggs);'
    );
    patch(
      'if(r()>this.survive){this.kill(i);continue}',
      'const sv_a=(this.sex[i]===0&&this.inf[i]===1&&this.surv_inf!==undefined)?this.surv_inf:this.survive;if(r()>sv_a){this.kill(i);continue}'
    );
  } else if (mode === 'adult-both') {
    patch(
      'E=this.pois(this.eggs*(fi?1-this.sf:1));',
      'E=this.pois(this.eggs);'
    );
    patch(
      'if(r()>this.survive){this.kill(i);continue}',
      'const sv_a=(this.inf[i]===1&&this.surv_inf!==undefined)?this.surv_inf:this.survive;if(r()>sv_a){this.kill(i);continue}'
    );
  }
  return new Function(src + '\nreturn {Sim, Theory};')();
}

if (!isMainThread) {
  const engines = {};
  const { html, maxDays } = workerData;
  parentPort.on('message', (j) => {
    if (j === null) {
      parentPort.close();
      return;
    }
    const key = `${j.mode}|${j.layout}`;
    const { Sim } = engines[key] || (engines[key] = loadEngine(html, j.mode, j.layout));
    const opts = {
      seed: j.seed,
      sf: j.sf,
      sh: 1,
      mu: 0.01,
      immigrants: 0,
    };
    if (j.mode === 'adult-female' || j.mode === 'adult-both') {
      opts.surv_inf = solveAdultSurvival(j.sf, 0.9);
    }
    const s = new Sim(opts);
    s.seedShare(j.p0);
    let outcome = 'undecided';
    let days = maxDays;
    for (let d = 0; d < maxDays; d++) {
      s.step();
      const pf = s.hist[s.hist.length - 1].pf;
      if (pf > 0.9) {
        outcome = 'took over';
        days = d + 1;
        break;
      }
      if (pf < 0.005) {
        outcome = 'died out';
        days = d + 1;
        break;
      }
    }
    parentPort.postMessage({
      v: j.v,
      mode: j.mode,
      layout: j.layout,
      sf: j.sf,
      off: j.off,
      seed: j.seed,
      scale: 1,
      outcome,
      days,
      maxDays,
      pfEnd: +s.hist[s.hist.length - 1].pf.toFixed(4),
    });
  });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const seeds = +(process.argv[2] || 50);
  const maxDays = +(process.env.MAXDAYS || 1500);
  const html = readFileSync(here + '../../app/index.html', 'utf8');
  for (const layout of ['nearest', 'scattered']) {
    for (const mode of ['egg', 'emergence', 'adult-female', 'adult-both']) {
      loadEngine(html, mode, layout);
    }
  }
  const { Theory } = loadEngine(html, 'egg', 'nearest');
  const offsets = [];
  for (let o = -8; o <= 8; o++) offsets.push(o);

  const jobs = [];
  for (const layout of ['nearest', 'scattered']) {
    for (const mode of ['egg', 'emergence', 'adult-female', 'adult-both']) {
      const v = `${mode} (${layout})`;
      for (const sf of COSTS) {
        const thr = Theory.roots(sf, 1, 0.01).thr;
        for (const off of offsets) {
          const p0 = thr + off / 100;
          if (p0 <= 0.002 || p0 >= 0.998) continue;
          for (let k = 0; k < seeds; k++) {
            jobs.push({ v, mode, layout, sf, off, p0, seed: 200 + k });
          }
        }
      }
    }
  }

  const total = jobs.length;
  const t0 = Date.now();
  let done = 0;
  let next = 0;
  const nWorkers = Math.min(cpus().length, total);
  await Promise.all(
    Array.from({ length: nWorkers }, () =>
      new Promise((ok, fail) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData: { html, maxDays } });
        const feed = () => w.postMessage(next < total ? jobs[next++] : null);
        w.on('message', (m) => {
          process.stdout.write(JSON.stringify(m) + '\n');
          if (++done % 1500 === 0) {
            process.stderr.write(`${done}/${total} ${((Date.now() - t0) / 60000).toFixed(2)} min\n`);
          }
          feed();
        });
        w.on('error', fail);
        w.on('exit', ok);
        feed();
      })
    )
  );
  process.stderr.write(`done ${done}/${total} in ${((Date.now() - t0) / 60000).toFixed(2)} min\n`);
}
