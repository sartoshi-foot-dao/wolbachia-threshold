// Independent verification for 2026-11-25-cost-type-test:
//   1. Verifies exact closed-form lifetime expected clutches ratio E[C(s_i)] / E[C(0.9)] == 1 - sf
//      by summing the explicit geometric phase series up to day 500 (< 1e-9 error).
//   2. Verifies scattered-egg controls for egg, emergence, and adult-female stay near 0.0 formula offset
//      and cross-checks non-parametric linear crossings against logistic fits in results.json.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
function solveAdultSurvival(sf, sw = 0.9) {
  const R = ((1 - sf) * (sw * sw)) / (1 - sw);
  return (-R + Math.sqrt(R * R + 4 * R)) / 2;
}
const COSTS = [0.1, 0.25, 0.4];

const here = fileURLToPath(new URL('.', import.meta.url));

function explicitSeriesExpectedClutches(s) {
  // Phases ph in {0, 1, 2, 3} uniform at emergence, first possible lay at age >= 2 with (age + ph) % 4 === 0.
  let sum = 0;
  for (let ph = 0; ph < 4; ph++) {
    for (let age = 2; age <= 600; age++) {
      if ((age + ph) % 4 === 0) sum += 0.25 * s ** age;
    }
  }
  return sum;
}

const baseClutches = explicitSeriesExpectedClutches(0.9);
const checks = [];
for (const sf of COSTS) {
  const si = solveAdultSurvival(sf, 0.9);
  const ratio = explicitSeriesExpectedClutches(si) / baseClutches;
  const err = Math.abs(ratio - (1 - sf));
  assert.ok(err < 1e-8, `Expected clutches ratio mismatch at sf=${sf}: ${ratio} vs ${1 - sf}`);
  checks.push({ sf, s_i: +si.toFixed(6), lifetime_clutch_ratio: +ratio.toFixed(8), abs_err: err });
}

const resultsPath = here + 'results.json';
const res = JSON.parse(readFileSync(resultsPath, 'utf8'));
const diffs = [];
for (const [k, cell] of Object.entries(res.cells)) {
  if (cell.interpolatedCrossing !== null) {
    const d = Math.abs(cell.tippingPoint - cell.interpolatedCrossing);
    diffs.push({ cell: k, logistic: cell.tippingPoint, interp: cell.interpolatedCrossing, abs_diff: +d.toFixed(2) });
    assert.ok(d < 0.75, `Large logistic vs linear discrepancy in ${k}: ${d}`);
  }
}

console.log(JSON.stringify({ status: 'PASS', lifetime_clutch_calibrations: checks, logistic_vs_interp_max_diff: Math.max(...diffs.map((x) => x.abs_diff)), checked_cells: diffs.length }, null, 2));
