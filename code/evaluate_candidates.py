"""Score the frozen CANDIDATE predictions once NASA has resolved some of them.

Author: Jefferson Alfredo Conza-Fajardo (script written with Claude Code)

Usage (from the project folder):

  1. Download a fresh copy of the Kepler cumulative KOI table, for example:
     https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+kepoi_name,koi_disposition+from+cumulative&format=csv
     and save it as data/kepler_koi_cumulative_LATER.csv
  2. python3 code/evaluate_candidates.py data/kepler_koi_cumulative_LATER.csv
     (add --report reports/candidate_status.md to also write a Markdown report)

The monthly GitHub workflow (.github/workflows/check-candidates.yml) does
both steps on its own and commits the report only when it changes.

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

import argparse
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


def evaluate(later_path: str) -> list[str]:
    """Return the report as Markdown lines (no dates, so it only changes with the data)."""
    summary = json.loads(SUMMARY.read_text(encoding="utf-8"))
    sha = hashlib.sha256(PRED_CSV.read_bytes()).hexdigest()
    if sha != summary["csv_sha256"]:
        sys.exit(f"STOP: {PRED_CSV.name} changed after {summary['frozen_on']} (SHA-256 mismatch).")

    pred = pd.read_csv(PRED_CSV)
    later = pd.read_csv(later_path, usecols=["kepoi_name", "koi_disposition"])
    merged = pred.merge(later, on="kepoi_name", how="left")
    status = merged["koi_disposition"].fillna("MISSING").value_counts()

    out = [
        "# Status of the frozen candidate predictions",
        "",
        f"Predictions frozen on **{summary['frozen_on']}** · SHA-256 of "
        f"`results/candidate_predictions.csv` verified: `{sha[:12]}…`",
        "",
        "Guess written before any answer was known: *I'm 70% sure that, on the resolved "
        "candidates, the frozen model's score will beat the baseline (37.9%).*",
        "",
        f"## Current NASA disposition of the {len(pred):,} frozen candidates",
        "",
        "| Disposition | Count |",
        "|---|---:|",
    ]
    out += [f"| {k} | {int(v):,} |" for k, v in status.sort_index().items()]

    resolved = merged[merged["koi_disposition"].isin(["CONFIRMED", "FALSE POSITIVE"])]
    n = len(resolved)
    if n == 0:
        out += ["", "No candidate has been resolved yet."]
        return out

    y = (resolved["koi_disposition"] == "CONFIRMED").to_numpy(dtype=float)
    p = resolved["p_planet"].to_numpy(dtype=float)
    base_rate = summary["train_confirmed_rate"]
    model_score = avg_log10_likelihood(y, p)
    base_score = avg_log10_likelihood(y, np.full(n, base_rate))

    out += [
        "",
        f"## Resolved so far: {n:,} ({int(y.sum()):,} CONFIRMED, {int(n - y.sum()):,} FALSE POSITIVE)",
        "",
        f"- Expected CONFIRMED among them: {p.sum():.1f} · observed: {int(y.sum())}",
        f"- Score (avg log10 likelihood): model **{model_score:.4f}** vs baseline **{base_score:.4f}** "
        f"→ {'model ahead' if model_score > base_score else 'baseline ahead'}",
        f"- Accuracy at 0.50: {np.mean((p >= 0.5) == (y == 1)):.3f}",
        "- Caution: the first objects to be resolved are probably not a random sample.",
        "",
        "## Calibration (predicted vs actual % CONFIRMED)",
        "",
        "| Bin | n | Predicted | Actual |",
        "|---|---:|---:|---:|",
    ]
    edges = np.linspace(0, 1, 11)
    idx = np.clip(np.digitize(p, edges) - 1, 0, 9)
    gap_sum = 0.0
    for b in range(10):
        m = idx == b
        if m.sum() == 0:
            continue
        pred_pct, obs_pct = 100 * p[m].mean(), 100 * y[m].mean()
        gap_sum += m.sum() * abs(pred_pct - obs_pct)
        out.append(f"| {10*b}-{10*b+10}% | {m.sum()} | {pred_pct:.1f}% | {obs_pct:.1f}% |")
    out += [
        "",
        f"Average gap (weighted): **{gap_sum / n:.1f} percentage points**",
        "",
        "## \"I don't know\" rule",
        "",
        "| Zone | n | Actual CONFIRMED | Model expected |",
        "|---|---:|---:|---:|",
    ]
    for zone in ["discard", "dont_know", "point_telescope"]:
        m = (resolved["zone"] == zone).to_numpy()
        if m.sum():
            out.append(f"| {zone} | {m.sum()} | {100 * y[m].mean():.1f}% | {100 * p[m].mean():.1f}% |")
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description="Score the frozen CANDIDATE predictions.")
    parser.add_argument("later_table", help="fresh copy of the Kepler cumulative KOI table (CSV)")
    parser.add_argument("--report", help="also write the report to this Markdown file")
    args = parser.parse_args()
    text = "\n".join(evaluate(args.later_table)) + "\n"
    print(text)
    if args.report:
        path = Path(args.report)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
