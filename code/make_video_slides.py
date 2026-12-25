"""Render 3 crisp 1280x720 slides for the 60-second Kepler Exoplanets video."""

import os
import shutil
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WORK = Path("/tmp/kepler_video")
WORK.mkdir(parents=True, exist_ok=True)


def make_figure_slide(
    out_path: Path,
    badge_text: str,
    title_text: str,
    fig_path: Path,
    footer_text: str,
    badge_color: str = "#1e3a8a",
    badge_edge: str = "#60a5fa",
) -> None:
    fig = plt.figure(figsize=(12.8, 7.2), dpi=100)
    fig.patch.set_facecolor("#070d1f")

    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, 12.8)
    ax.set_ylim(0, 7.2)
    ax.set_aspect("equal")
    ax.axis("off")

    # Subtle starfield background
    rng = np.random.default_rng(7)
    ax.scatter(
        rng.uniform(0.1, 12.7, 90),
        rng.uniform(0.1, 7.1, 90),
        s=rng.uniform(2, 12, 90),
        color="#e2e8f0",
        alpha=rng.uniform(0.08, 0.35, 90),
        edgecolors="none",
        zorder=1,
    )

    # Header pill badge
    badge_w = max(3.6, len(badge_text) * 0.145 + 0.5)
    badge = FancyBboxPatch(
        (0.55, 6.26), badge_w, 0.44,
        boxstyle="round,pad=0.05,rounding_size=0.14",
        facecolor=badge_color, edgecolor=badge_edge, linewidth=1.4, alpha=0.92, zorder=3,
    )
    ax.add_patch(badge)
    ax.text(
        0.55 + badge_w / 2, 6.48, badge_text,
        color="#dbeafe", fontsize=11.5, fontweight="bold", ha="center", va="center", zorder=4,
    )

    # Slide title
    ax.text(
        0.55, 5.72, title_text,
        color="#f8fafc", fontsize=25.5, fontweight="bold", ha="left", va="center", zorder=4,
    )

    # Clean white rounded card holding the figure
    card_x, card_y, card_w, card_h = 0.48, 1.05, 11.84, 4.22
    card = FancyBboxPatch(
        (card_x, card_y), card_w, card_h,
        boxstyle="round,pad=0.06,rounding_size=0.18",
        facecolor="#ffffff", edgecolor="#334155", linewidth=1.5, zorder=2,
    )
    ax.add_patch(card)

    img = Image.open(fig_path).convert("RGBA")
    iw, ih = img.size
    aspect = iw / ih
    max_w = card_w - 0.34
    max_h = card_h - 0.28
    if max_w / max_h > aspect:
        draw_h = max_h
        draw_w = draw_h * aspect
    else:
        draw_w = max_w
        draw_h = draw_w / aspect
    cx = card_x + card_w / 2
    cy = card_y + card_h / 2
    ax.imshow(
        np.asarray(img),
        extent=(cx - draw_w / 2, cx + draw_w / 2, cy - draw_h / 2, cy + draw_h / 2),
        interpolation="lanczos",
        zorder=3,
    )

    # Bottom callout bar
    bar = FancyBboxPatch(
        (0.48, 0.34), 11.84, 0.50,
        boxstyle="round,pad=0.04,rounding_size=0.12",
        facecolor="#0f172a", edgecolor="#1e293b", linewidth=1.2, zorder=3,
    )
    ax.add_patch(bar)
    ax.text(
        6.40, 0.59, footer_text,
        color="#38bdf8", fontsize=12.8, fontweight="bold", ha="center", va="center", zorder=4,
    )

    fig.savefig(out_path, dpi=100, facecolor="#070d1f")
    plt.close(fig)
    print(f"Saved slide: {out_path} ({out_path.stat().st_size / 1024:.1f} KB)")


def main() -> None:
    shutil.copy2(ROOT / "thumbnail" / "kepler_thumbnail.png", WORK / "slide1.png")
    print(f"Copied slide1 (clean thumbnail): {WORK / 'slide1.png'}")

    make_figure_slide(
        out_path=WORK / "slide2.png",
        badge_text="MODEL & LOCKED TEST (n = 1,465)",
        title_text="5 Physical Signals Beat Baseline (+7.8 pp)",
        fig_path=ROOT / "writeup" / "fig1_weights_and_scores.png",
        footer_text="7,327 NASA Kepler KOIs  ·  80/20 Star-Grouped Split  ·  Strongest Parameter: Radius (−2.69)",
    )

    make_figure_slide(
        out_path=WORK / "slide3.png",
        badge_text="CALIBRATION & TELESCOPE POLICY",
        title_text="2.6% Avg Gap — Saying “I Don’t Know” Saves Checks",
        fig_path=ROOT / "writeup" / "fig2_calibration_and_policy.png",
        footer_text="High Bins Overconfident (As Predicted)  ·  Wasted Telescope Checks Cut: 40.3% → 24.5%",
        badge_color="#065f46",
        badge_edge="#34d399",
    )


if __name__ == "__main__":
    main()
