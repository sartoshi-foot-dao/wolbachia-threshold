# Cost-type experiment (PLAN step 3)

2026-11-25. Addresses [issue 3](https://github.com/sartoshi-foot-dao/wolbachia-threshold/issues/3).

## Question

Does the container-crowding discount (~4 to 5 percentage points below the textbook threshold formula) depend on *how* a Wolbachia strain pays its fecundity/fitness cost—before larval crowding (`egg`), after larval crowding (`emergence`), or through adult survival (`adult-female`, `adult-both`)?

## Calibration check

For each nominal cost `sf` in `{0.10, 0.25, 0.40}`, all four modes are calibrated to have the same well-mixed textbook tipping point (`Theory.roots`):

- **egg**: infected females lay `(1 - sf)` as many eggs before density-dependent mortality inside containers.
- **emergence**: infected females lay equal clutches (`1.0`), so infected and wild broods compete equally; on day 10 (`emerge`), newly emerged infected adults keep with probability `(1 - sf)`.
- **adult-female**: daily infected female survival `s_i` solves `s_i^2 / (1 - s_i) = (1 - sf) * s_w^2 / (1 - s_w)` (`s_w = 0.90`, maturation day 2, laying cadence every 4 days). Exact numerical roots (`abs_err < 2e-15`): `0.891080`, `0.874201`, `0.850991`. Infected males stay at `s_w = 0.90`.
- **adult-both**: both infected females and infected males carry survival `s_i`.

## Method

`run.mjs`: 4 modes × 2 layouts (`nearest` container crowding vs `scattered` every egg to a random container) × 3 costs (`0.10, 0.25, 0.40`) × 17 starting offsets (`-8..+8` points around formula) × 50 seeds (`200..249`) = **20,400 runs**, `MAXDAYS=1500` (~10.7 min).

`analyze.mjs`: logistic regression against starting offset with 2,000 seed-paired bootstrap resamples.
`recheck.mjs`: independent solver verification (`Theory.roots` parity, clutch-lifetime ratio `abs_err < 2e-15`, logistic regression sanity against `interpolatedCrossing`).

## Result (tipping-point offset from formula, 95% CI)

| Mode (nearest crowding) | 10% face cost | 25% face cost | 40% face cost |
|---|---|---|---|
| **egg** (pre-crowding) | −3.94 [−4.28, −3.56] | −3.93 [−4.18, −3.67] | −1.48 [−1.92, −1.06] |
| **emergence** (post-crowding) | −2.69 [−3.02, −2.35] | +2.05 [+1.69, +2.39] | +9.35 [+8.58, +10.65] |
| **adult-female** (exact clutch survival) | −4.00 [−4.29, −3.69] | −3.40 [−3.78, −3.03] | −0.08 [−0.42, +0.26] |
| **adult-both** (both sexes survival) | −2.90 [−3.23, −2.53] | +1.73 [+1.40, +2.05] | +9.68 [+8.75, +11.23] |

Well-mixed control (`scattered`, every egg placed in a random container):

| Mode (scattered) | 10% face cost | 25% face cost | 40% face cost |
|---|---|---|---|
| **egg** | +0.14 [−0.12, +0.40] | −0.20 [−0.50, +0.10] | +0.18 [−0.10, +0.44] |
| **emergence** | +0.68 [+0.40, +0.96] | +2.04 [+1.72, +2.36] | +4.83 [+4.51, +5.14] |
| **adult-female** | −0.28 [−0.58, +0.00] | −1.76 [−2.08, −1.44] | −2.64 [−2.96, −2.32] |
| **adult-both** | +0.38 [+0.10, +0.64] | +2.46 [+2.14, +2.78] | +6.21 [+5.89, +6.56] |

## Interpretation & caveats

1. **Moving the fecundity cost past container crowding (`egg -> emergence`) erases the entire container-crowding discount** (`-5.98 [-6.39, -5.54]` points at 25% cost; `nearest - scattered` drops from `-3.73` points to `+0.01` points). Only pre-crowding egg reductions relax larval competition.
2. **`seedShare()` warm-up transient.** Initializing day-0 larvae from the stable age distribution without pre-thinning `emergence` cohorts or boosting adult-death larval cohorts shifts even the *scattered* baselines (+2.04 vs −1.76 at 25%). Consequently, spatial comparisons must contrast `(nearest - scattered)` *within* each mode, where `egg` retains −3.73 points and `emergence` shows +0.01 points.
3. **Why `adult-female` still keeps a −1.64 point spatial discount (`nearest - scattered`) at 25%.** Infected mothers die slightly faster, which reduces their overlapping clutches on a 10-day horizon inside local neighborhood clusters even when day-1 eggs are unchanged—the cost is spread over weeks rather than absent from competition.
4. **Male survival (`adult-both`) moves the threshold upward sharply** (+5.13 points vs `adult-female` at 25%; +9.76 at 40%) because shorter-lived infected males trigger fewer incompatible matings.
5. **Horizon.** At `MAXDAYS=1500`, 95 `egg (nearest) 40%` runs remain undecided (`-3.39` if counted as take-overs vs `-1.48` as failures).
