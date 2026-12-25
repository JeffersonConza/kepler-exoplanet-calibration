"""Kepler KOI exoplanet probability & calibration analysis.

Author: Jefferson Alfredo Conza-Fajardo (with Antigravity CLI assistance)
Course: Probability for AI (PAI), Fall 2026

Strictly follows PREDICTION.md:
- Features (log10-transformed, standardized on training set only):
    Simple (2): koi_prad, koi_model_snr
    Full   (5): koi_period, koi_duration, koi_depth, koi_prad, koi_model_snr
- No leakage columns (koi_score, koi_fpflag_* excluded).
- Grouped 80/20 train/locked-test split by host star (kepid), seed=2026.
- Models trained by gradient ascent on average log-likelihood.
- Locked test set opened once at the end.
"""

import json
import os
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "kepler_koi_cumulative.csv"
TRAIN_OUT = ROOT / "data" / "train.csv"
TEST_OUT = ROOT / "data" / "locked_test.csv"
RESULTS_OUT = ROOT / "results" / "metrics.json"
FIG1_OUT = ROOT / "writeup" / "fig1_weights_and_scores.png"
FIG2_OUT = ROOT / "writeup" / "fig2_calibration_and_policy.png"

SEED = 2026
SIMPLE_FEATURES = ["koi_prad", "koi_model_snr"]
FULL_FEATURES = [
    "koi_period",
    "koi_duration",
    "koi_depth",
    "koi_prad",
    "koi_model_snr",
]
FEATURE_LABELS = {
    "koi_period": "Orbital period\nlog10(koi_period)",
    "koi_duration": "Transit duration\nlog10(koi_duration)",
    "koi_depth": "Transit depth\nlog10(koi_depth)",
    "koi_prad": "Estimated radius\nlog10(koi_prad)",
    "koi_model_snr": "Signal-to-noise\nlog10(koi_model_snr)",
}


def sigmoid(z: np.ndarray) -> np.ndarray:
    z = np.clip(z, -35.0, 35.0)
    return 1.0 / (1.0 + np.exp(-z))


def avg_log10_likelihood(y: np.ndarray, p: np.ndarray) -> float:
    eps = 1e-12
    p = np.clip(p, eps, 1.0 - eps)
    return float(np.mean(y * np.log10(p) + (1.0 - y) * np.log10(1.0 - p)))


def train_logistic_gradient_ascent(
    X: np.ndarray,
    y: np.ndarray,
    lr: float = 0.2,
    steps: int = 8000,
) -> tuple[np.ndarray, float]:
    """Fit logistic regression by maximizing average natural log-likelihood."""
    n, d = X.shape
    Xb = np.column_stack([np.ones(n), X])
    theta = np.zeros(d + 1, dtype=float)
    for _ in range(steps):
        p = sigmoid(Xb @ theta)
        grad = (Xb.T @ (y - p)) / n
        theta += lr * grad
    final_grad_norm = float(np.linalg.norm((Xb.T @ (y - sigmoid(Xb @ theta))) / n))
    return theta, final_grad_norm


def predict_proba(X: np.ndarray, theta: np.ndarray) -> np.ndarray:
    Xb = np.column_stack([np.ones(X.shape[0]), X])
    return sigmoid(Xb @ theta)


def calibration_table(y: np.ndarray, p: np.ndarray, n_bins: int = 10) -> dict:
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    bins = []
    weighted_gap_sum = 0.0
    unweighted_gaps = []
    n_total = len(y)
    for i in range(n_bins):
        lo, hi = edges[i], edges[i + 1]
        if i < n_bins - 1:
            mask = (p >= lo) & (p < hi)
        else:
            mask = (p >= lo) & (p <= hi)
        cnt = int(mask.sum())
        if cnt == 0:
            continue
        mean_pred = float(p[mask].mean())
        obs_rate = float(y[mask].mean())
        gap = float(abs(mean_pred - obs_rate))
        signed = float(mean_pred - obs_rate)
        # Directional extremity: above 50%, predicting higher than observed is overconfident;
        # below 50%, predicting closer to 0 than observed (obs > pred) is overconfident.
        if mean_pred >= 0.5:
            if signed > 0.03:
                label = "overconfident"
            elif signed < -0.03:
                label = "underconfident"
            else:
                label = "calibrated"
        else:
            if signed < -0.03:
                label = "overconfident"
            elif signed > 0.03:
                label = "underconfident"
            else:
                label = "calibrated"
        weighted_gap_sum += cnt * gap
        unweighted_gaps.append(gap)
        bins.append(
            {
                "bin": f"{int(lo*100)}-{int(hi*100)}%",
                "lo": float(lo),
                "hi": float(hi),
                "count": cnt,
                "mean_pred": mean_pred,
                "obs_rate": obs_rate,
                "abs_gap": gap,
                "signed_pred_minus_obs": signed,
                "status": label,
            }
        )
    return {
        "bins": bins,
        "average_gap_weighted": float(weighted_gap_sum / n_total),
        "average_gap_unweighted": float(np.mean(unweighted_gaps)),
    }


def policy_summary(y: np.ndarray, p: np.ndarray, low: float = 0.20, high: float = 0.80) -> dict:
    n = len(y)
    confirm = p >= high
    discard = p <= low
    abstain = (~confirm) & (~discard)
    decided = confirm | discard

    decided_acc = float(
        ((confirm & (y == 1)).sum() + (discard & (y == 0)).sum()) / decided.sum()
    )
    confirm_prec = float(y[confirm].mean()) if confirm.sum() else 0.0
    confirm_wasted = float(1.0 - confirm_prec)
    discard_fn_rate = float(y[discard].mean()) if discard.sum() else 0.0

    # Compare with naive threshold 0.50
    naive_pos = p >= 0.50
    naive_acc = float((naive_pos == y).mean())
    naive_wasted = float(1.0 - y[naive_pos].mean()) if naive_pos.sum() else 0.0

    return {
        "thresholds": {"low": low, "high": high},
        "confirm_count": int(confirm.sum()),
        "confirm_share": float(confirm.mean()),
        "confirm_precision": confirm_prec,
        "confirm_false_alarm_rate": confirm_wasted,
        "abstain_count": int(abstain.sum()),
        "abstain_share": float(abstain.mean()),
        "abstain_true_planet_rate": float(y[abstain].mean()) if abstain.sum() else 0.0,
        "discard_count": int(discard.sum()),
        "discard_share": float(discard.mean()),
        "discard_missed_planet_rate": discard_fn_rate,
        "decided_accuracy": decided_acc,
        "naive_050_accuracy": naive_acc,
        "naive_050_false_alarm_rate": naive_wasted,
    }


def main() -> None:
    df = pd.read_csv(DATA_PATH)
    raw_total = len(df)
    disp_counts = {k: int(v) for k, v in df["koi_disposition"].value_counts(dropna=False).items()}

    # Exclude CANDIDATE rows (disposition not yet confirmed or refuted)
    labeled = df[df["koi_disposition"].isin(["CONFIRMED", "FALSE POSITIVE"])].copy()
    n_candidates_excluded = raw_total - len(labeled)

    # Exclude missing or non-positive physical features (log10 requires > 0)
    valid_mask = np.ones(len(labeled), dtype=bool)
    for col in FULL_FEATURES:
        vals = pd.to_numeric(labeled[col], errors="coerce")
        labeled[col] = vals
        valid_mask &= vals.notna() & (vals > 0)
    clean = labeled[valid_mask].copy()
    n_invalid_excluded = len(labeled) - len(clean)
    clean["label"] = (clean["koi_disposition"] == "CONFIRMED").astype(int)

    # Grouped 80/20 split by star (kepid)
    unique_stars = np.sort(clean["kepid"].unique())
    rng = np.random.default_rng(SEED)
    shuffled_stars = rng.permutation(unique_stars)
    n_train_stars = int(round(0.80 * len(shuffled_stars)))
    train_stars = set(shuffled_stars[:n_train_stars])
    test_stars = set(shuffled_stars[n_train_stars:])

    train_df = clean[clean["kepid"].isin(train_stars)].copy()
    test_df = clean[clean["kepid"].isin(test_stars)].copy()
    assert len(set(train_df["kepid"]).intersection(set(test_df["kepid"]))) == 0

    train_df.to_csv(TRAIN_OUT, index=False)
    test_df.to_csv(TEST_OUT, index=False)

    # Log10 transform + train-only standardization
    X_train_log = np.log10(train_df[FULL_FEATURES].to_numpy(dtype=float))
    X_test_log = np.log10(test_df[FULL_FEATURES].to_numpy(dtype=float))
    train_mean = X_train_log.mean(axis=0)
    train_std = X_train_log.std(axis=0)
    X_train_std = (X_train_log - train_mean) / train_std
    X_test_std = (X_test_log - train_mean) / train_std

    y_train = train_df["label"].to_numpy(dtype=int)
    y_test = test_df["label"].to_numpy(dtype=int)

    # Indices for Simple (2-feature) model
    simple_idx = [FULL_FEATURES.index(f) for f in SIMPLE_FEATURES]

    # ---- Train ONLY on training set ----
    p_base_val = float(y_train.mean())
    p_base_train = np.full_like(y_train, p_base_val, dtype=float)
    theta_simple, grad_simple = train_logistic_gradient_ascent(
        X_train_std[:, simple_idx], y_train, lr=0.25, steps=8000
    )
    theta_full, grad_full = train_logistic_gradient_ascent(
        X_train_std, y_train, lr=0.25, steps=10000
    )

    p_simple_train = predict_proba(X_train_std[:, simple_idx], theta_simple)
    p_full_train = predict_proba(X_train_std, theta_full)

    # Majority-class prediction on train
    maj_label = 1 if p_base_val >= 0.5 else 0

    # ---- Open LOCKED TEST SET once ----
    p_base_test = np.full_like(y_test, p_base_val, dtype=float)
    p_simple_test = predict_proba(X_test_std[:, simple_idx], theta_simple)
    p_full_test = predict_proba(X_test_std, theta_full)

    base_test_acc = float(np.mean(maj_label == y_test))
    simple_test_acc = float(np.mean((p_simple_test >= 0.5) == y_test))
    full_test_acc = float(np.mean((p_full_test >= 0.5) == y_test))

    base_test_score = avg_log10_likelihood(y_test, p_base_test)
    simple_test_score = avg_log10_likelihood(y_test, p_simple_test)
    full_test_score = avg_log10_likelihood(y_test, p_full_test)

    # Calibration on locked test set
    cal_simple = calibration_table(y_test, p_simple_test, n_bins=10)
    cal_full = calibration_table(y_test, p_full_test, n_bins=10)

    # "I don't know" telescope policy on locked test set
    pol_full = policy_summary(y_test, p_full_test, low=0.20, high=0.80)

    # Bootstrap 95% CI on locked test set (1,000 resamples)
    boot_rng = np.random.default_rng(SEED + 1)
    n_test = len(y_test)
    boot_acc, boot_score, boot_gap = [], [], []
    for _ in range(1000):
        idx = boot_rng.integers(0, n_test, size=n_test)
        yb, pb = y_test[idx], p_full_test[idx]
        boot_acc.append(float(np.mean((pb >= 0.5) == yb)))
        boot_score.append(avg_log10_likelihood(yb, pb))
        boot_gap.append(calibration_table(yb, pb, n_bins=10)["average_gap_weighted"])

    ci95 = lambda arr: [float(np.percentile(arr, 2.5)), float(np.percentile(arr, 97.5))]

    metrics = {
        "data": {
            "raw_total": raw_total,
            "disposition_counts": disp_counts,
            "candidates_excluded": n_candidates_excluded,
            "invalid_feature_rows_excluded": n_invalid_excluded,
            "clean_total": int(len(clean)),
            "clean_confirmed": int(clean["label"].sum()),
            "clean_false_positive": int((clean["label"] == 0).sum()),
            "clean_unique_stars": int(len(unique_stars)),
            "train_rows": int(len(train_df)),
            "train_stars": int(len(train_stars)),
            "train_confirmed": int(y_train.sum()),
            "train_confirmed_rate": p_base_val,
            "test_rows": int(len(test_df)),
            "test_stars": int(len(test_stars)),
            "test_confirmed": int(y_test.sum()),
            "test_confirmed_rate": float(y_test.mean()),
            "majority_class": "CONFIRMED" if maj_label == 1 else "FALSE POSITIVE",
            "seed": SEED,
        },
        "standardization": {
            f: {"mean_log10": float(train_mean[i]), "std_log10": float(train_std[i])}
            for i, f in enumerate(FULL_FEATURES)
        },
        "models": {
            "baseline": {
                "p_train": p_base_val,
                "train_score": avg_log10_likelihood(y_train, p_base_train),
                "test_score": base_test_score,
                "test_accuracy": base_test_acc,
            },
            "simple_2feat": {
                "features": SIMPLE_FEATURES,
                "intercept": float(theta_simple[0]),
                "parameters": {
                    SIMPLE_FEATURES[i]: float(theta_simple[i + 1])
                    for i in range(len(SIMPLE_FEATURES))
                },
                "final_grad_norm": grad_simple,
                "train_score": avg_log10_likelihood(y_train, p_simple_train),
                "test_score": simple_test_score,
                "test_accuracy": simple_test_acc,
                "calibration": cal_simple,
            },
            "full_5feat": {
                "features": FULL_FEATURES,
                "intercept": float(theta_full[0]),
                "parameters": {
                    FULL_FEATURES[i]: float(theta_full[i + 1])
                    for i in range(len(FULL_FEATURES))
                },
                "final_grad_norm": grad_full,
                "train_score": avg_log10_likelihood(y_train, p_full_train),
                "test_score": full_test_score,
                "test_accuracy": full_test_acc,
                "test_accuracy_ci95": ci95(boot_acc),
                "test_score_ci95": ci95(boot_score),
                "avg_gap_ci95": ci95(boot_gap),
                "calibration": cal_full,
                "policy": pol_full,
            },
        },
    }

    # Check Jefferson's strongest feature prediction
    params_abs = {k: abs(v) for k, v in metrics["models"]["full_5feat"]["parameters"].items()}
    strongest = max(params_abs, key=params_abs.get)
    metrics["prediction_check"] = {
        "strongest_feature_actual": strongest,
        "strongest_param_value": metrics["models"]["full_5feat"]["parameters"][strongest],
        "predicted_strongest": "koi_prad",
        "strongest_matched": strongest == "koi_prad",
    }

    RESULTS_OUT.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    # ---- Figure 1: Standardized Parameters + Locked Test Score & Accuracy ----
    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 9.5})
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.4, 3.25), dpi=300)
    fig.patch.set_facecolor("white")

    # Panel A: Standardized parameters (sorted by absolute value)
    items = sorted(
        metrics["models"]["full_5feat"]["parameters"].items(),
        key=lambda kv: abs(kv[1]),
    )
    labels = [FEATURE_LABELS[k] for k, _ in items]
    vals = [v for _, v in items]
    colors = ["#2563eb" if v >= 0 else "#dc2626" for v in vals]
    y_pos = np.arange(len(items))
    bars = ax1.barh(y_pos, vals, color=colors, height=0.62, edgecolor="none")
    ax1.axvline(0, color="#334155", linewidth=0.9)
    ax1.set_yticks(y_pos)
    ax1.set_yticklabels(labels, fontsize=8.3)
    ax1.set_xlabel("Standardized parameter θ (per +1 SD of log10 feature)", fontsize=8.8)
    ax1.set_title("A. Learned parameters (5-feature model)", fontsize=10, fontweight="bold", pad=8)
    ax1.grid(axis="x", linestyle="--", alpha=0.35, color="#94a3b8")
    ax1.set_axisbelow(True)
    ax1.spines["top"].set_visible(False)
    ax1.spines["right"].set_visible(False)
    max_abs = max(abs(v) for v in vals)
    ax1.set_xlim(-max_abs * 1.38, max_abs * 1.38)
    for b, v in zip(bars, vals):
        offset = max_abs * 0.05 if v >= 0 else -max_abs * 0.05
        ha = "left" if v >= 0 else "right"
        ax1.text(v + offset, b.get_y() + b.get_height() / 2, f"{v:+.2f}", va="center", ha=ha, fontsize=8.2, fontweight="bold", color="#0f172a")

    # Panel B: Locked test score (avg log10 likelihood) and accuracy
    model_names = ["Baseline\n(majority)", "Simple\n(2 features)", "Full\n(5 features)"]
    scores = [base_test_score, simple_test_score, full_test_score]
    accs = [base_test_acc * 100, simple_test_acc * 100, full_test_acc * 100]
    x = np.arange(len(model_names))
    b_colors = ["#94a3b8", "#60a5fa", "#1d4ed8"]
    bars2 = ax2.bar(x, scores, color=b_colors, width=0.56, edgecolor="none")
    ax2.set_xticks(x)
    ax2.set_xticklabels(model_names, fontsize=8.7)
    ax2.set_ylabel("Avg log10 likelihood (score, closer to 0 is better)", fontsize=8.5)
    ax2.set_title("B. Locked test set comparison (n = " + f"{n_test:,}" + ")", fontsize=10, fontweight="bold", pad=8)
    ax2.axhline(0, color="#334155", linewidth=0.9)
    ax2.set_ylim(min(scores) * 1.28, 0.015)
    ax2.grid(axis="y", linestyle="--", alpha=0.35, color="#94a3b8")
    ax2.set_axisbelow(True)
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_visible(False)
    for b, s, a in zip(bars2, scores, accs):
        ax2.text(
            b.get_x() + b.get_width() / 2,
            s - 0.012,
            f"score {s:.3f}\n({a:.1f}% acc)",
            ha="center",
            va="top",
            fontsize=7.9,
            fontweight="bold",
            color="#0f172a",
        )

    fig.tight_layout(w_pad=2.4)
    fig.savefig(FIG1_OUT, dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)

    # ---- Figure 2: Calibration Curve + "I don't know" Telescope Policy ----
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.4, 3.3), dpi=300)
    fig.patch.set_facecolor("white")

    # Panel A: Calibration curve
    bins_f = cal_full["bins"]
    preds = np.array([b["mean_pred"] for b in bins_f])
    obs = np.array([b["obs_rate"] for b in bins_f])
    cnts = np.array([b["count"] for b in bins_f])
    sizes = 35 + 190 * (cnts / cnts.max())

    ax1.plot([0, 1], [0, 1], "--", color="#64748b", linewidth=1.2, label="Perfectly calibrated")
    ax1.scatter(preds, obs, s=sizes, color="#2563eb", alpha=0.88, edgecolor="#0f172a", linewidth=0.7, zorder=4, label="Full 5-feat bins")
    ax1.plot(preds, obs, "-", color="#2563eb", linewidth=1.4, alpha=0.75, zorder=3)
    for x0, y0, c0 in zip(preds, obs, cnts):
        dy = -0.085 if y0 > x0 else 0.065
        if y0 < 0.12:
            dy = 0.075
        if y0 > 0.88:
            dy = -0.085
        ax1.annotate(f"n={c0}", (x0, y0), xytext=(0, dy * 130), textcoords="offset points", ha="center", fontsize=6.6, color="#334155")

    ax1.set_xlim(-0.02, 1.02)
    ax1.set_ylim(-0.02, 1.05)
    ax1.set_xlabel("Model predicted P(CONFIRMED)", fontsize=8.8)
    ax1.set_ylabel("Actual fraction CONFIRMED", fontsize=8.8)
    avg_gap = cal_full["average_gap_weighted"]
    ax1.set_title(f"A. Calibration curve (avg gap = {avg_gap*100:.1f}%)", fontsize=10, fontweight="bold", pad=8)
    ax1.legend(loc="upper left", fontsize=7.8, frameon=True, facecolor="white", edgecolor="#e2e8f0")
    ax1.grid(linestyle="--", alpha=0.35, color="#94a3b8")
    ax1.spines["top"].set_visible(False)
    ax1.spines["right"].set_visible(False)

    # Panel B: "I don't know" telescope policy breakdown
    zone_names = [
        f"Discard\n(P ≤ 0.20)\n{pol_full['discard_count']} KOIs ({pol_full['discard_share']*100:.0f}%)",
        f"\"I don't know\"\n(0.20 < P < 0.80)\n{pol_full['abstain_count']} KOIs ({pol_full['abstain_share']*100:.0f}%)",
        f"Point telescope\n(P ≥ 0.80)\n{pol_full['confirm_count']} KOIs ({pol_full['confirm_share']*100:.0f}%)",
    ]
    planet_pcts = [
        pol_full["discard_missed_planet_rate"] * 100,
        pol_full["abstain_true_planet_rate"] * 100,
        pol_full["confirm_precision"] * 100,
    ]
    fp_pcts = [100 - v for v in planet_pcts]
    zx = np.arange(3)
    ax2.bar(zx, planet_pcts, width=0.58, color="#2563eb", label="Confirmed planets (%)")
    ax2.bar(zx, fp_pcts, bottom=planet_pcts, width=0.58, color="#cbd5e1", label="False positives (%)")
    for xi, pp, fp in zip(zx, planet_pcts, fp_pcts):
        if pp >= 14:
            ax2.text(xi, pp / 2, f"{pp:.1f}%", ha="center", va="center", fontsize=8.3, fontweight="bold", color="white")
        else:
            ax2.text(xi, pp + 3, f"{pp:.1f}%", ha="center", va="bottom", fontsize=7.6, fontweight="bold", color="#1e3a8a")
        if fp >= 18:
            ax2.text(xi, pp + fp / 2, f"{fp:.1f}%", ha="center", va="center", fontsize=8.1, color="#1e293b")
    ax2.set_xticks(zx)
    ax2.set_xticklabels(zone_names, fontsize=8.0)
    ax2.set_ylim(0, 108)
    ax2.set_ylabel("Share within zone (%)", fontsize=8.8)
    ax2.set_title("B. \"I don't know\" telescope rule (locked test)", fontsize=10, fontweight="bold", pad=8)
    ax2.legend(loc="upper center", bbox_to_anchor=(0.5, 1.01), ncol=2, fontsize=7.5, frameon=False)
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_visible(False)

    fig.tight_layout(w_pad=2.4)
    fig.savefig(FIG2_OUT, dpi=300, bbox_inches="tight", facecolor="white")
    plt.close(fig)

    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
