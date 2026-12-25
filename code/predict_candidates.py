"""Freeze predictions for the Kepler CANDIDATE objects the model never saw.

Author: Jefferson Alfredo Conza-Fajardo (script written with Claude Code)
Course: Probability for AI (PAI), Fall 2026 -- follow-up to the final project

Story
-----
The final project trained a logistic regression on Kepler objects that NASA
had already labeled CONFIRMED or FALSE POSITIVE, and left out the 1,977
objects still labeled CANDIDATE. Nobody knows their true label yet. This
script applies the *frozen* 5-feature model (parameters and train-only
standardization read from results/metrics.json -- nothing is refit) to every
CANDIDATE with valid features, and writes:

  results/candidate_predictions.csv   one row per candidate: P(planet) and zone
  results/candidate_predictions_summary.json
      counts, expected number of future confirmations, and the SHA-256 of the
      CSV, so anyone can check later that the predictions were not edited.

When NASA resolves some of these objects, run code/evaluate_candidates.py on
a fresh download of the archive table to score the frozen predictions.

Each candidate i is a Bernoulli trial: Y_i = 1 if it ends up CONFIRMED.
The model says P(Y_i = 1) = sigma(theta_0 + sum_j theta_j * x_ij), where
x_ij = (log10(feature_j) - train mean) / train SD.
"""

import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "kepler_koi_cumulative.csv"
METRICS_PATH = ROOT / "results" / "metrics.json"
CSV_OUT = ROOT / "results" / "candidate_predictions.csv"
SUMMARY_OUT = ROOT / "results" / "candidate_predictions_summary.json"

FROZEN_ON = "2026-12-24"


def sigmoid(z: np.ndarray) -> np.ndarray:
    z = np.clip(z, -35.0, 35.0)
    return 1.0 / (1.0 + np.exp(-z))


def main() -> None:
    metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
    model = metrics["models"]["full_5feat"]
    features = model["features"]
    std = metrics["standardization"]
    low = model["policy"]["thresholds"]["low"]
    high = model["policy"]["thresholds"]["high"]

    df = pd.read_csv(DATA_PATH)
    cand = df[df["koi_disposition"] == "CANDIDATE"].copy()
    n_candidates = len(cand)

    # Same cleaning rule as the final project: log10 needs every feature > 0.
    valid = np.ones(len(cand), dtype=bool)
    for f in features:
        vals = pd.to_numeric(cand[f], errors="coerce")
        cand[f] = vals
        valid &= (vals.notna() & (vals > 0)).to_numpy()
    cand = cand[valid].copy()

    # Frozen model: standardize with TRAINING statistics, then sigma(weighted sum).
    z = np.full(len(cand), model["intercept"], dtype=float)
    for f in features:
        x = (np.log10(cand[f].to_numpy()) - std[f]["mean_log10"]) / std[f]["std_log10"]
        z += model["parameters"][f] * x
    p = sigmoid(z)

    cand["p_planet"] = np.round(p, 4)
    cand["zone"] = np.where(p >= high, "point_telescope", np.where(p <= low, "discard", "dont_know"))
    out = cand[["kepid", "kepoi_name"] + features + ["p_planet", "zone"]]
    out = out.sort_values("kepoi_name").reset_index(drop=True)
    out.to_csv(CSV_OUT, index=False, lineterminator="\n")

    sha256 = hashlib.sha256(CSV_OUT.read_bytes()).hexdigest()

    # Expected number of future confirmations: sum of independent Bernoullis.
    expected = float(p.sum())
    sd = float(np.sqrt((p * (1 - p)).sum()))

    def zone_stats(mask: np.ndarray) -> dict:
        return {
            "count": int(mask.sum()),
            "expected_confirmed": round(float(p[mask].sum()), 1),
            "mean_p": round(float(p[mask].mean()), 4) if mask.any() else None,
        }

    # How different are candidates from the objects the model learned from?
    train = pd.read_csv(ROOT / "data" / "train.csv")
    shift = {
        f: {
            "train_median": round(float(train[f].median()), 3),
            "candidate_median": round(float(cand[f].median()), 3),
        }
        for f in features
    }

    summary = {
        "frozen_on": FROZEN_ON,
        "model": "full_5feat logistic regression from results/metrics.json (not refit)",
        "thresholds": {"discard_if_p_at_most": low, "point_telescope_if_p_at_least": high},
        "candidates_in_table": n_candidates,
        "candidates_invalid_features_excluded": int(n_candidates - len(cand)),
        "candidates_predicted": int(len(cand)),
        "expected_confirmed_total": round(expected, 1),
        "expected_confirmed_sd_if_independent": round(sd, 1),
        "expected_confirmed_share": round(expected / len(cand), 4),
        "train_confirmed_rate": round(metrics["data"]["train_confirmed_rate"], 4),
        "zones": {
            "discard": zone_stats(p <= low),
            "dont_know": zone_stats((p > low) & (p < high)),
            "point_telescope": zone_stats(p >= high),
        },
        "p_histogram_10pct_bins": [int(c) for c in np.histogram(p, bins=np.linspace(0, 1, 11))[0]],
        "feature_medians_train_vs_candidates": shift,
        "csv_file": "results/candidate_predictions.csv",
        "csv_sha256": sha256,
    }
    SUMMARY_OUT.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
