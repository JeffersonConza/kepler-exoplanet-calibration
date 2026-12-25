# Frozen predictions for 1,872 unresolved Kepler candidates

**Frozen on:** 2026-12-24 · **File:** `results/candidate_predictions.csv` ·
**SHA-256:** `3d7a8a3476c851622bdf9a0713a901b8a0788022d7f8a3a0cbe2de21fe2b5240`

## Why

The final project left out the 1,977 objects that NASA still labels
**CANDIDATE**, because nobody knows yet whether they are real planets. The
model never saw them. That makes them a true test of the future: I write the
model's predictions down today, and score them when NASA resolves some of these
objects. The predictions cannot be changed later without the SHA-256 above
changing too, and the git commit date shows when they were made.

## What the model says

The 5-feature logistic regression from the final project was applied without
refitting (same parameters, same train-only log₁₀ standardization, same
"I don't know" rule). 105 candidates were skipped because a feature is missing
or not positive, which is the same cleaning rule as the project.

| Zone | Candidates | Mean P(planet) | Expected confirmations |
|---|---:|---:|---:|
| Discard (P ≤ 0.20) | 267 | 7.2% | 19.3 |
| I don't know (0.20 < P < 0.80) | 1,534 | 50.7% | 777.9 |
| Point telescope (P ≥ 0.80) | 71 | 84.8% | 60.2 |
| **All** | **1,872** | **45.8%** | **857.5** |

If every candidate were an independent Bernoulli trial with exactly the model's
probability, the number of confirmations would be 857.5 ± 19.4 (one standard
deviation). The real uncertainty is larger, for the reasons below.

## Why the model may be wrong here

- **Candidates look different from the training objects.** Median signal-to-noise
  is 11.0 for candidates against 31.1 in training; median period 18.4 vs 7.7 days;
  median radius 1.74 vs 2.61 Earth radii. The model is extrapolating to fainter,
  smaller, longer-period signals, which are exactly the hard cases.
- **NASA will not resolve a random sample.** Easy cases tend to be resolved first,
  so the first scores may be biased.
- **Resolution may be slow.** The Kepler mission has ended, and many objects have
  stayed CANDIDATE for years. Few may change soon.

## My guess before any answer is known

Written on 2026-12-24, before any of these candidates is resolved:

> **I'm 70% sure that**, on the candidates NASA resolves as CONFIRMED or FALSE
> POSITIVE, the frozen model's **score** (average log₁₀ likelihood) will still
> **beat the baseline** that gives every object the training confirmed rate (37.9%).

I picked this guess from three options Claude Code suggested (the other two were
about fewer confirmations than expected, and about the "point telescope" group
being confirmed less often than 84.8%).

## How to check later

A GitHub workflow (`.github/workflows/check-candidates.yml`) does this on day 1 of
every month and writes the result to [`reports/candidate_status.md`](reports/candidate_status.md),
keeping a dated copy in `reports/history/` whenever the status changes. To check by hand:

1. Download a fresh copy of the Kepler cumulative KOI table from the NASA
   Exoplanet Archive (the URL is in `code/evaluate_candidates.py`).
2. Run `python3 code/evaluate_candidates.py <new_table.csv>`.
3. The script checks the SHA-256 first, then reports the score against the
   baseline, accuracy, calibration with the average gap, and the
   "I don't know" rule, only for the candidates that are now CONFIRMED or
   FALSE POSITIVE.

Scripts: `code/predict_candidates.py` (makes the predictions) and
`code/evaluate_candidates.py` (scores them). Both were written with Claude Code;
the summary numbers are in `results/candidate_predictions_summary.json`.
