"""Build a clean, publication-grade 2-page PDF writeup (>= 11 pt body font)."""

import json
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    HRFlowable,
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
M = json.loads((ROOT / "results" / "metrics.json").read_text(encoding="utf-8"))
FIG1 = ROOT / "writeup" / "fig1_weights_and_scores.png"
FIG2 = ROOT / "writeup" / "fig2_calibration_and_policy.png"
OUT = ROOT / "writeup" / "Kepler_Exoplanets_Calibration_Writeup.pdf"


def build() -> None:
    d = M["data"]
    base = M["models"]["baseline"]
    simp = M["models"]["simple_2feat"]
    full = M["models"]["full_5feat"]
    pol = full["policy"]
    cal = full["calibration"]
    p_map = full["parameters"]

    doc = SimpleDocTemplate(
        str(OUT),
        pagesize=letter,
        leftMargin=0.50 * inch,
        rightMargin=0.50 * inch,
        topMargin=0.38 * inch,
        bottomMargin=0.36 * inch,
        title="Can Logistic Regression Hunt Exoplanets? Calibration on NASA Kepler Data",
        author="Jefferson Alfredo Conza-Fajardo",
    )

    NAVY = colors.HexColor("#0f172a")
    BLUE = colors.HexColor("#1d4ed8")
    SLATE = colors.HexColor("#475569")
    LIGHT_BG = colors.HexColor("#f1f5f9")
    RULE = colors.HexColor("#cbd5e1")

    title_s = ParagraphStyle(
        "Title", fontName="Helvetica-Bold", fontSize=17.5, leading=20.5,
        textColor=NAVY, alignment=TA_LEFT, spaceAfter=2,
    )
    # All text styles are >= 11 pt: WRITEUP-TEMPLATE.md asks for "11 pt or larger" (audit fix, 2026-12-22)
    meta_s = ParagraphStyle(
        "Meta", fontName="Helvetica", fontSize=11.0, leading=13.2,
        textColor=SLATE, spaceAfter=5,
    )
    h2_s = ParagraphStyle(
        "H2", fontName="Helvetica-Bold", fontSize=11.6, leading=13.5,
        textColor=BLUE, spaceBefore=5.5, spaceAfter=2,
    )
    # Body font strictly 11 pt (per WRITEUP-TEMPLATE.md requirement)
    body_s = ParagraphStyle(
        "Body", fontName="Helvetica", fontSize=11.0, leading=13.9,
        textColor=NAVY, alignment=TA_JUSTIFY, spaceAfter=3.6,
    )
    cap_s = ParagraphStyle(
        "Caption", fontName="Helvetica-Oblique", fontSize=11.0, leading=13.0,
        textColor=SLATE, alignment=TA_LEFT, spaceBefore=2, spaceAfter=3.5,
    )
    small_s = ParagraphStyle(
        "Small", fontName="Helvetica", fontSize=11.0, leading=13.0,
        textColor=SLATE, alignment=TA_LEFT, spaceAfter=2,
    )
    tbl_s = ParagraphStyle(
        "Tbl", fontName="Helvetica", fontSize=11.0, leading=13.0, textColor=NAVY, alignment=TA_CENTER,
    )
    tbl_l = ParagraphStyle(
        "TblL", fontName="Helvetica", fontSize=11.0, leading=13.0, textColor=NAVY, alignment=TA_LEFT,
    )
    tbl_h = ParagraphStyle(
        "TblH", fontName="Helvetica-Bold", fontSize=11.0, leading=13.0, textColor=colors.white, alignment=TA_CENTER,
    )

    content_w = letter[0] - 1.00 * inch  # 7.50 in
    story = []

    # ---- PAGE 1 ----
    story.append(Paragraph(
        "Can Logistic Regression Hunt Exoplanets? Calibrated Probabilities on NASA Kepler Data",
        title_s,
    ))
    story.append(Paragraph(
        "Jefferson Alfredo Conza-Fajardo &nbsp;&middot;&nbsp; Probability for AI, Fall 2026 &nbsp;&middot;&nbsp; Data: NASA Exoplanet Archive",
        meta_s,
    ))
    story.append(HRFlowable(width="100%", thickness=1.2, color=BLUE, spaceAfter=4))

    story.append(Paragraph("The question", h2_s))
    story.append(Paragraph(
        "When NASA's Kepler telescope detects a periodic dip in a star's brightness, astronomers must decide whether to spend scarce follow-up telescope time checking if it is a real planet or a false positive (such as an eclipsing binary star). Can a simple logistic regression model using only five observable physical signals output <i>calibrated</i> probabilities honest enough to guide that decision? <b>Before downloading the data</b>, I predicted (<b>70% sure</b>) that the model would clearly beat the majority-class baseline, that estimated planet radius (<i>koi_prad</i>) would be the strongest negative parameter, and that raw probabilities would be slightly overconfident at the extremes.",
        body_s,
    ))

    story.append(Paragraph("The data", h2_s))
    story.append(Paragraph(
        f"I downloaded the official Cumulative Kepler Objects of Interest (KOI) table from the NASA Exoplanet Archive TAP API (accessed Dec 22, 2026): <b>{d['raw_total']:,} total rows</b> "
        f"({d['disposition_counts']['FALSE POSITIVE']:,} FALSE POSITIVE, {d['disposition_counts']['CONFIRMED']:,} CONFIRMED, and {d['candidates_excluded']:,} CANDIDATE). "
        f"I excluded all {d['candidates_excluded']:,} unconfirmed CANDIDATE rows and {d['invalid_feature_rows_excluded']} rows with missing or non-positive physical values (needed for log<sub>10</sub>), leaving "
        f"<b>{d['clean_total']:,} labeled KOIs across {d['clean_unique_stars']:,} unique host stars</b> "
        f"({d['clean_confirmed']:,} confirmed planets, {d['clean_false_positive']:,} false positives). "
        "To prevent data leakage, I excluded all disposition-derived columns (<i>koi_score</i> and <i>koi_fpflag_*</i>).",
        body_s,
    ))

    story.append(Paragraph("The model", h2_s))
    story.append(Paragraph(
        "Each KOI is modeled as a Bernoulli outcome (1 = CONFIRMED planet, 0 = FALSE POSITIVE) whose probability is P(planet | x) = &sigma;(&theta;<sub>0</sub> + &Sigma; &theta;<sub>j</sub>x<sub>j</sub>). "
        "Each feature is log<sub>10</sub>-transformed and standardized using only training-set means and standard deviations. "
        "I compared three models: (1) a <b>baseline</b> with only &theta;<sub>0</sub> predicting the training planet share ("
        f"{d['train_confirmed_rate']*100:.1f}%), (2) a <b>simple 2-feature model</b> (radius and signal-to-noise ratio), and "
        "(3) a <b>full 5-feature model</b> (orbital period, transit duration, transit depth, estimated radius, and signal-to-noise). "
        "All parameters were learned by gradient ascent on the training set's average log-likelihood (converging to gradient norm &lt; 10<sup>&minus;11</sup>). "
        "Higher <b>score</b> (average log<sub>10</sub> likelihood, closer to 0) means the model makes the observed labels more likely.",
        body_s,
    ))

    story.append(Paragraph("The test", h2_s))
    story.append(Paragraph(
        f"Because multi-planet systems share the same star, I split the dataset <b>80% / 20% grouped by host star (<i>kepid</i>, seed 2026)</b> so no star appeared in both sets: "
        f"<b>{d['train_rows']:,} KOIs ({d['train_stars']:,} stars)</b> for training and <b>{d['test_rows']:,} KOIs ({d['test_stars']:,} stars; {d['test_confirmed']:,} confirmed, {d['test_confirmed_rate']*100:.1f}%)</b> as a <b>locked test set</b>. "
        "I opened the locked test set once, after training all three models and locking all preprocessing.",
        body_s,
    ))

    # Figure 1 embedded at bottom of Page 1
    story.append(Spacer(1, 3))
    fig1_w = content_w * 0.80
    fig1_h = fig1_w * (3.25 / 9.4)
    img1 = Image(str(FIG1), width=fig1_w, height=fig1_h)
    img1.hAlign = "CENTER"
    story.append(img1)
    story.append(Paragraph(
        f"<b>Figure 1.</b> (A) Standardized parameters of the 5-feature model (&theta;<sub>0</sub> = {full['intercept']:.2f}); radius (<i>koi_prad</i>) has the largest magnitude ({p_map['koi_prad']:+.2f}). "
        f"(B) Locked test set (n = {d['test_rows']:,}): score improves from {base['test_score']:.3f} (baseline) and {simp['test_score']:.3f} (2 features) to <b>{full['test_score']:.3f}</b>.",
        cap_s,
    ))

    # ---- PAGE 2 ----
    story.append(PageBreak())
    story.append(Paragraph("Results on the locked test set", h2_s))

    # Compact summary table
    t_data = [
        [Paragraph("Model", tbl_h), Paragraph("Features", tbl_h), Paragraph("Test score (log<sub>10</sub>)", tbl_h), Paragraph("Test acc (0.50)", tbl_h), Paragraph("Avg gap", tbl_h)],
        [Paragraph("Baseline (majority)", tbl_l), Paragraph("0 (intercept only)", tbl_s), Paragraph(f"{base['test_score']:.3f}", tbl_s), Paragraph(f"{base['test_accuracy']*100:.1f}%", tbl_s), Paragraph("—", tbl_s)],
        [Paragraph("Simple logistic", tbl_l), Paragraph("2 (radius, SNR)", tbl_s), Paragraph(f"{simp['test_score']:.3f}", tbl_s), Paragraph(f"{simp['test_accuracy']*100:.1f}%", tbl_s), Paragraph(f"{simp['calibration']['average_gap_weighted']*100:.1f}%", tbl_s)],
        [Paragraph("<b>Full logistic</b>", tbl_l), Paragraph("<b>5 (all physical)</b>", tbl_s), Paragraph(f"<b>{full['test_score']:.3f}</b>", tbl_s), Paragraph(f"<b>{full['test_accuracy']*100:.1f}%</b>", tbl_s), Paragraph(f"<b>{cal['average_gap_weighted']*100:.1f}%</b>", tbl_s)],
    ]
    tbl = Table(t_data, colWidths=[1.65 * inch, 1.55 * inch, 1.45 * inch, 1.4 * inch, 1.41 * inch])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BLUE),
        ("BACKGROUND", (0, 3), (-1, 3), LIGHT_BG),
        ("GRID", (0, 0), (-1, -1), 0.5, RULE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 3.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 5))

    fig2_w = content_w * 0.86
    fig2_h = fig2_w * (3.3 / 9.4)
    img2 = Image(str(FIG2), width=fig2_w, height=fig2_h)
    img2.hAlign = "CENTER"
    story.append(img2)
    story.append(Paragraph(
        f"<b>Figure 2.</b> (A) Calibration on the locked test set (n = {d['test_rows']:,}): weighted <b>average gap = {cal['average_gap_weighted']*100:.1f}%</b> (unweighted {cal['average_gap_unweighted']*100:.1f}%); the bins from 60% up sit below the diagonal (overconfident). "
        f"(B) <i>Saying &ldquo;I don&rsquo;t know&rdquo;</i>: the discard zone (P &le; 0.20) is {(1-pol['discard_missed_planet_rate'])*100:.1f}% false positives; pointing the telescope at P &ge; 0.80 wastes {pol['confirm_false_alarm_rate']*100:.1f}% of checks (vs. {pol['naive_050_false_alarm_rate']*100:.1f}% at 0.50); {pol['abstain_share']*100:.1f}% of KOIs stay in &ldquo;I don&rsquo;t know.&rdquo;",
        cap_s,
    ))

    story.append(Paragraph(
        f"On the locked test set, the 5-feature model achieves <b>{full['test_accuracy']*100:.1f}% accuracy</b> (+{(full['test_accuracy']-base['test_accuracy'])*100:.1f} pp above the {base['test_accuracy']*100:.1f}% majority baseline) and raises the score from {base['test_score']:.3f} to <b>{full['test_score']:.3f}</b>. "
        f"On the {pol['confirm_count']+pol['discard_count']} KOIs outside the &ldquo;I don&rsquo;t know&rdquo; zone (P &le; 0.20 or P &ge; 0.80), accuracy reaches <b>{pol['decided_accuracy']*100:.1f}%</b>, while only {pol['discard_missed_planet_rate']*100:.1f}% of discarded KOIs were true planets.",
        body_s,
    ))

    story.append(Paragraph("How sure are you? (and what didn&rsquo;t work)", h2_s))
    acc_lo, acc_hi = [v * 100 for v in full["test_accuracy_ci95"]]
    sc_lo, sc_hi = full["test_score_ci95"]
    gap_lo, gap_hi = [v * 100 for v in full["avg_gap_ci95"]]
    story.append(Paragraph(
        f"<b>Bootstrap uncertainty (1,000 resamples of the locked test set):</b> 95% intervals are <b>{acc_lo:.1f}%&ndash;{acc_hi:.1f}%</b> for accuracy, <b>{sc_lo:.3f} to {sc_hi:.3f}</b> for score, and <b>{gap_lo:.1f}%&ndash;{gap_hi:.1f}%</b> for calibration average gap. "
        "I am confident that these five signals strongly separate obvious false positives from plausible planets, and much less confident in the 90&ndash;100% bin because it contains only 9 locked-test KOIs.",
        body_s,
    ))
    story.append(Paragraph(
        "<b>Checking my pre-data guess (70% sure):</b> Two parts held up and the third only partly. (1) The 5-feature model clearly beat the baseline (+7.8 pp accuracy, +0.067 log<sub>10</sub> score). "
        f"(2) Estimated radius (<i>koi_prad</i>, {p_map['koi_prad']:+.2f}) was indeed the strongest physical parameter, pushing giant bodies sharply toward false positive. "
        "(3) Predictions were <b>overconfident at the high end</b> (e.g., 70&ndash;80% bin averaged 74.4% predicted vs. 63.7% actual; 80&ndash;90% averaged 83.1% vs. 72.7%), but not at the low end: the 0&ndash;10% bin was calibrated (2.5% vs. 2.7%).",
        body_s,
    ))
    story.append(Paragraph(
        "<b>What didn&rsquo;t work:</b> The <b>2-feature simple model</b> (radius + SNR) improved log<sub>10</sub> score over the baseline (&minus;0.244 vs. &minus;0.284), yet <i>lost</i> accuracy at the 0.50 threshold (<b>62.7% vs. 64.0%</b>) and was poorly calibrated (<b>14.5% average gap</b>). "
        "It lacked orbital period and transit duration, which help distinguish grazing binaries from planets. Also, <b>65.3%</b> of KOIs still fell in the &ldquo;I don&rsquo;t know&rdquo; zone because raw transit summaries alone cannot replace light-curve shape checks or vetting flags.",
        body_s,
    ))

    story.append(Paragraph("Sources &amp; AI disclosure", h2_s))
    story.append(Paragraph(
        "<b>Data:</b> NASA Exoplanet Archive, Kepler Cumulative KOI Table (<i>cumulative</i>, via TAP at exoplanetarchive.ipac.caltech.edu; Caltech/IPAC, public domain / NASA citation policy; accessed Dec 22, 2026).",
        small_s,
    ))
    story.append(Paragraph(
        "<b>AI use:</b> Jefferson Conza chose the format, question, pre-data prediction (70%), model design (M2), and star-grouped split (T2), and reviewed the outputs. "
        "Antigravity CLI (Google DeepMind) downloaded the NASA CSV, wrote the Python/NumPy scripts, generated figures, thumbnail, this PDF, draft prose, and the TTS video (Edge TTS + <i>ffmpeg</i>). "
        "Claude Code (Anthropic) audited every number against the results file and refined wording and font sizes (logged in <i>AI-NOTES.md</i>).",
        small_s,
    ))

    doc.build(story)
    print(f"Built PDF: {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    build()
