# Plan: from blog finding to preprint

**Target claim.** When larvae compete within each breeding container, and container-mates tend to share infection status, a Wolbachia cost paid in eggs counts for less than its face value, so the invasion threshold falls. A cost paid through adult survival gets no such discount.

**Target venue.** bioRxiv, then *Journal of Theoretical Biology* or *Theoretical Population Biology*. *American Naturalist* or *Proc B* only if the formula is clean and the *Aedes* case shows the effect matters in practice.

**Biggest risk.** The effect is already known in another form. Reuter, Lehmann & Guillaume (2008) showed that local population regulation helps cytoplasmic incompatibility invade. Step 1 decides whether there is a paper.

Status values: `todo`, `doing` (issue claimed), `done` (LOG entry linked), `dropped` (with a reason).

| # | Step | Decides | Status |
|---|---|---|---|
| 1 | Read Reuter et al. 2008, Haygood & Turelli 2009, Hancock, Sinkins & Godfray 2011 and Wade & Stevens 1994 in full; write how each relates to our claim | Whether the brood-size mechanism is new | todo |
| 2 | Rerun the tipping points with 200+ seeds per point, 1-point spacing, logistic fits with confidence intervals, populations 1×, 4× and 16× | Whether the shifts (−3.3, −3.7, −1.7 points; +6 crowding versus −3 mating) are bigger than noise, and whether the odd 40% row is real | doing: 1× done 2026-11-15 (shifts real: −4.2, −4.7, −1.9 to −2.9; see LOG); 4× running, 16× todo |
| 3 | Cost-type experiment: the same formula threshold reached through an egg cost, a hatch cost and an adult-death cost | Whether how a cost is paid changes the threshold, as the mechanism predicts | done: `2026-11-25` — at 25%, `egg` −3.93 vs `emergence` +2.05 (`nearest − scattered`: −3.73 vs +0.01 pts), `adult-female` −3.40 (−1.64 spatial), `adult-both` +1.73; see [LOG](LOG.md) |
| 4 | Derive the discount: effective cost ≈ egg cost × (1 − c·R), with c the crowding elasticity and R the excess same-status share among container-mates. Measure c and R in the model and check the predicted against the simulated thresholds across all variants | Whether there is a formula, or only a description of one model | todo |
| 5 | Sweeps: clutch split across 1 to k containers, mosquitoes per container, mating and movement range, form of crowding (Beverton–Holt, Ricker, contest), crowding acting on development time | Where the effect survives and where it vanishes | todo |
| 6 | One scenario with *Aedes* and wMel parameters from the literature, plus a release-based threshold instead of uniform seeding | Whether the effect is large enough to change release planning | todo |
| 7 | Draft the paper; stalled wave goes in the supplement | | todo |

Steps 2 and 3 need only compute and can start at once. Step 1 should finish before much writing.
