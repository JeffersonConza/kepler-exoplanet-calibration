"""Generate a crisp 1280x720 (16:9) YouTube-style thumbnail for the final project."""

import json
import os
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Ellipse, FancyBboxPatch
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
METRICS = json.loads((ROOT / "results" / "metrics.json").read_text(encoding="utf-8"))
OUT = ROOT / "thumbnail" / "kepler_thumbnail.png"


def main() -> None:
    acc = METRICS["models"]["full_5feat"]["test_accuracy"] * 100
    avg_gap = METRICS["models"]["full_5feat"]["calibration"]["average_gap_weighted"] * 100
    n_test = METRICS["data"]["test_rows"]
    bins = METRICS["models"]["full_5feat"]["calibration"]["bins"]
    preds = np.array([b["mean_pred"] for b in bins])
    obs = np.array([b["obs_rate"] for b in bins])

    fig = plt.figure(figsize=(12.8, 7.2), dpi=100)
    fig.patch.set_facecolor("#070d1f")

    # Background starfield canvas
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 12.8)
    ax.set_ylim(0, 7.2)
    ax.axis("off")

    # Subtle radial glow behind planet
    rng = np.random.default_rng(42)
    sx = rng.uniform(0.1, 12.7, 160)
    sy = rng.uniform(0.1, 7.1, 160)
    ss = rng.uniform(2, 18, 160)
    sa = rng.uniform(0.15, 0.75, 160)
    ax.scatter(sx, sy, s=ss, color="#e2e8f0", alpha=sa, edgecolors="none", zorder=1)

    # Top badge
    badge = FancyBboxPatch(
        (0.75, 5.85), 4.55, 0.62,
        boxstyle="round,pad=0.08,rounding_size=0.18",
        facecolor="#1e3a8a", edgecolor="#60a5fa", linewidth=1.6, alpha=0.92, zorder=3
    )
    ax.add_patch(badge)
    ax.text(
        3.025, 6.16, "PROBABILITY FOR AI  ·  KEPLER",
        color="#dbeafe", fontsize=14.5, fontweight="bold", ha="center", va="center", zorder=4
    )

    # Main Title
    ax.text(
        0.70, 4.98, "Can Logistic Regression",
        color="#f8fafc", fontsize=37, fontweight="bold", ha="left", va="center", zorder=4
    )
    ax.text(
        0.70, 4.10, "Hunt Exoplanets?",
        color="#38bdf8", fontsize=46, fontweight="bold", ha="left", va="center", zorder=4
    )

    # Subtitle
    ax.text(
        0.70, 3.15, "Real NASA data  ·  Is 80% really 80%?",
        color="#e2e8f0", fontsize=19.5, fontweight="bold", ha="left", va="center", zorder=4
    )

    # Two stat pills at bottom left
    pill1 = FancyBboxPatch(
        (0.75, 1.15), 2.85, 1.15,
        boxstyle="round,pad=0.08,rounding_size=0.18",
        facecolor="#0f172a", edgecolor="#38bdf8", linewidth=2.0, zorder=3
    )
    ax.add_patch(pill1)
    ax.text(2.175, 1.90, f"{acc:.1f}%", color="#38bdf8", fontsize=31, fontweight="bold", ha="center", va="center", zorder=4)
    ax.text(2.175, 1.40, f"Test Acc (n={n_test:,})", color="#94a3b8", fontsize=12.5, ha="center", va="center", zorder=4)

    pill2 = FancyBboxPatch(
        (3.95, 1.15), 2.85, 1.15,
        boxstyle="round,pad=0.08,rounding_size=0.18",
        facecolor="#0f172a", edgecolor="#34d399", linewidth=2.0, zorder=3
    )
    ax.add_patch(pill2)
    ax.text(5.375, 1.90, f"{avg_gap:.1f}%", color="#34d399", fontsize=31, fontweight="bold", ha="center", va="center", zorder=4)
    ax.text(5.375, 1.40, "Calibration Avg Gap", color="#94a3b8", fontsize=12.5, ha="center", va="center", zorder=4)

    # Stylized transit star + orbiting exoplanet (upper right)
    for rad, alph in [(1.45, 0.08), (1.18, 0.15), (0.96, 0.25)]:
        ax.add_patch(Circle((10.62, 5.10), rad, color="#fbbf24", alpha=alph, zorder=2))
    ax.add_patch(Circle((10.62, 5.10), 0.78, color="#fef08a", zorder=3))
    orbit = Ellipse((10.62, 5.10), 3.15, 0.88, angle=-12, fill=False, edgecolor="#60a5fa", linewidth=1.8, linestyle="--", alpha=0.65, zorder=3)
    ax.add_patch(orbit)
    ax.add_patch(Circle((10.30, 4.82), 0.20, facecolor="#020617", edgecolor="#38bdf8", linewidth=1.8, zorder=4))

    # Stylized calibration plot card (bottom right)
    card = FancyBboxPatch(
        (7.92, 0.85), 4.22, 2.95,
        boxstyle="round,pad=0.08,rounding_size=0.22",
        facecolor="#0f172a", edgecolor="#334155", linewidth=1.8, alpha=0.95, zorder=3
    )
    ax.add_patch(card)

    # Embedded calibration plot
    cal_ax = fig.add_axes([0.662, 0.165, 0.265, 0.305])
    cal_ax.set_facecolor("#0f172a")
    cal_ax.plot([0, 1], [0, 1], "--", color="#64748b", linewidth=1.8)
    cal_ax.plot(preds, obs, "-", color="#38bdf8", linewidth=2.6, zorder=3)
    cal_ax.scatter(preds, obs, s=75, color="#34d399", edgecolors="#f8fafc", linewidths=1.0, zorder=4)
    cal_ax.set_title("Locked Test Calibration", color="#f8fafc", fontsize=13.5, fontweight="bold", pad=8)
    cal_ax.set_xlabel("Predicted P(planet)", color="#94a3b8", fontsize=10.5)
    cal_ax.set_ylabel("Actual %", color="#94a3b8", fontsize=10.5)
    cal_ax.tick_params(colors="#94a3b8", labelsize=9.5)
    cal_ax.set_xlim(-0.03, 1.03)
    cal_ax.set_ylim(-0.03, 1.03)
    for sp in ["top", "right"]:
        cal_ax.spines[sp].set_visible(False)
    for sp in ["bottom", "left"]:
        cal_ax.spines[sp].set_color("#334155")
    cal_ax.grid(linestyle=":", alpha=0.35, color="#475569")

    # Author footer
    ax.text(0.75, 0.48, "Jefferson Alfredo Conza-Fajardo  ·  NASA Exoplanet Archive  ·  Fall 2026", color="#64748b", fontsize=13, ha="left", va="center", zorder=4)

    fig.savefig(OUT, dpi=100, facecolor="#070d1f")
    plt.close(fig)
    print(f"Saved thumbnail: {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
