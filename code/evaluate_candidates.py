"""Score the frozen CANDIDATE predictions once NASA has resolved some of them.

Author: Jefferson Alfredo Conza-Fajardo (script written with Claude Code)

Usage (in the future, from the project folder):

  1. Download a fresh copy of the Kepler cumulative KOI table, for example:
     https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+kepid,kepoi_name,koi_disposition+from+cumulative&format=csv
     and save it as data/kepler_koi_cumulative_LATER.csv
  2. python3 code/evaluate_candidates.py data/kepler_koi_cumulative_LATER.csv

It first checks that results/candidate_predictions.csv still has the SHA-256
recorded on the day the predictions were frozen (so they were not edited after
seeing the answers). Then, for every former CANDIDATE that is now CONFIRMED or
FALSE POSITIVE, it reports the course's measures:

  * score   = average log10 likelihood (higher is better), compared with a
              baseline that gives every object the training confirmed rate;
  * accuracy at 0.50;
  * calibration by 10% bins and the average gap (weighted by bin size);
  * the "I don't know" rule (discard P <= 0.20, point telescope P >= 0.80).

Caution: the objects NASA resolves first are probably not a random sample of
the candidates (easy cases get resolved sooner), so early results can be biased.
"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
PRED_CSV = ROOT / "results" / "candidate_predictions.csv"
SUMMARY = ROOT / "results" / "candidate_predictions_summary.json"


def avg_log10_likelihood(y: np.ndarray, p: np.ndarray) -> float:
    p = np.clip(p, 1e-12, 1 - 1e-12)
    return float(np.mean(y * np.log10(p) + (1 - y) * np.log10(1 - p)))


def main(later_path: str) -> None:
    summary = json.loads(SUMMARY.read_text(encoding="utf-8"))
    sha = hashlib.sha256(PRED_CSV.read_bytes()).hexdigest()
    if sha != summary["csv_sha256"]:
        sys.exit(f"STOP: {PRED_CSV.name} changed after {summary['frozen_on']} (SHA-256 mismatch).")
    print(f"Predictions frozen on {summary['frozen_on']}: SHA-256 OK")

    pred = pd.read_csv(PRED_CSV)
    later = pd.read_csv(later_path, usecols=["kepoi_name", "koi_disposition"])
    merged = pred.merge(later, on="kepoi_name", how="left")
    status = merged["koi_disposition"].fillna("MISSING").value_counts().to_dict()
    print("Current status of the frozen candidates:", status)

    resolved = merged[merged["koi_disposition"].isin(["CONFIRMED", "FALSE POSITIVE"])]
    n = len(resolved)
    if n == 0:
        print("No candidate has been resolved yet. Try again later.")
        return

    y = (resolved["koi_disposition"] == "CONFIRMED").to_numpy(dtype=float)
    p = resolved["p_planet"].to_numpy(dtype=float)
    base_rate = summary["train_confirmed_rate"]

    print(f"\nResolved: {n} ({int(y.sum())} CONFIRMED, {int(n - y.sum())} FALSE POSITIVE)")
    print(f"Expected CONFIRMED among them: {p.sum():.1f}   observed: {int(y.sum())}")
    print(f"Score (avg log10 likelihood): model {avg_log10_likelihood(y, p):.4f}   "
          f"baseline {avg_log10_likelihood(y, np.full(n, base_rate)):.4f}")
    print(f"Accuracy at 0.50: {np.mean((p >= 0.5) == (y == 1)):.3f}")

    print("\nCalibration (predicted vs actual % CONFIRMED):")
    edges = np.linspace(0, 1, 11)
    idx = np.clip(np.digitize(p, edges) - 1, 0, 9)
    gap_sum = 0.0
    for b in range(10):
        m = idx == b
        if m.sum() == 0:
            continue
        pred_pct, obs_pct = 100 * p[m].mean(), 100 * y[m].mean()
        gap_sum += m.sum() * abs(pred_pct - obs_pct)
        print(f"  {10*b:>3}-{10*b+10:<3}%  n={m.sum():>4}  predicted {pred_pct:5.1f}%  actual {obs_pct:5.1f}%")
    print(f"Average gap (weighted): {gap_sum / n:.1f} percentage points")

    print("\n\"I don't know\" rule:")
    for zone in ["discard", "dont_know", "point_telescope"]:
        m = (resolved["zone"] == zone).to_numpy()
        if m.sum():
            print(f"  {zone:<16} n={m.sum():>4}  actual CONFIRMED {100 * y[m].mean():5.1f}%  "
                  f"(model expected {100 * p[m].mean():5.1f}%)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 code/evaluate_candidates.py <later_archive_table.csv>")
    main(sys.argv[1])
