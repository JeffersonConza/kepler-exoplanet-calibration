# Can Logistic Regression Hunt Exoplanets? Calibrated Probabilities on NASA Kepler Data

Jefferson Alfredo Conza-Fajardo · Probability for AI, Fall 2026

## The question
When NASA's Kepler telescope detects a periodic dip in a star's brightness, astronomers must decide whether to spend scarce follow-up telescope time checking if it is a real planet or a false positive (such as an eclipsing binary star). Can a simple logistic regression model using only five observable physical signals output *calibrated* probabilities honest enough to guide that decision? **Before downloading the data**, I predicted (**70% sure**) that the model would clearly beat the majority-class baseline, that estimated planet radius (`koi_prad`) would be the strongest negative parameter, and that raw probabilities would be slightly overconfident at the extremes.

## The data
Downloaded from the NASA Exoplanet Archive Cumulative KOI table via TAP API (accessed Dec 22, 2026): **9,564 total rows** (4,839 FALSE POSITIVE, 2,748 CONFIRMED, 1,977 CANDIDATE). I excluded all 1,977 unconfirmed CANDIDATE rows and 260 rows with missing or non-positive physical values (needed for log10), leaving **7,327 labeled KOIs across 6,424 unique host stars** (2,746 confirmed planets, 4,581 false positives). Disposition-derived columns (`koi_score`, `koi_fpflag_*`) were excluded to prevent leakage.

## The model
Each KOI is modeled as a Bernoulli outcome (`1` = CONFIRMED, `0` = FALSE POSITIVE) with `P(planet | x) = σ(θ₀ + Σ θⱼxⱼ)`. Each physical feature is `log10`-transformed and standardized using only training-set mean and standard deviation. Three models were compared: (1) intercept-only **baseline** (37.9% training planet share), (2) **simple 2-feature model** (`koi_prad`, `koi_model_snr`), and (3) **full 5-feature model** (`koi_period`, `koi_duration`, `koi_depth`, `koi_prad`, `koi_model_snr`). Parameters were trained by gradient ascent on average log-likelihood (gradient norm < 10⁻¹¹). **Score** is average `log10` likelihood (closer to 0 is better).

## The test
To prevent leakage across multi-planet systems, I split **80% / 20% grouped by host star (`kepid`, seed 2026)**: **5,862 KOIs (5,139 stars)** for training and **1,465 KOIs (1,285 stars; 527 confirmed, 36.0%)** as a **locked test set**, opened once after training.

## Results
| Model | Features | Test score (log10) | Test acc (0.50) | Avg gap |
| :--- | :--- | :---: | :---: | :---: |
| Baseline (majority) | 0 (intercept only) | -0.284 | 64.0% | — |
| Simple logistic | 2 (radius, SNR) | -0.244 | 62.7% | 14.5% |
| **Full logistic** | **5 (all physical)** | **-0.217** | **71.8%** | **2.6%** |

* **Figure 1** (`fig1_weights_and_scores.png`): Standardized parameters (`θ₀ = -1.14`, `koi_prad = -2.69`, `koi_model_snr = +1.95`, `koi_period = +1.23`, `koi_duration = -0.84`, `koi_depth = -0.42`) and locked-test score/accuracy comparison.
* **Figure 2** (`fig2_calibration_and_policy.png`): Calibration curve (weighted **average gap = 2.6%**, unweighted = 4.2%) and *"I don't know"* telescope rule (`P ≤ 0.20` discard, `0.20 < P < 0.80` abstain, `P ≥ 0.80` point telescope). Wasted telescope checks drop from **40.3%** (naive 0.50) to **24.5%**; the discard zone is **96.3%** false positives (missed planets there: **3.7%**); accuracy on the 508 decided KOIs (`P ≤ 0.20` or `P ≥ 0.80`) is **94.1%**; **65.3%** remain in *"I don't know."*

## How sure are you? (and what didn't work)
* **Bootstrap 95% CIs (1,000 resamples):** accuracy `69.5%–74.2%`, score `-0.228 to -0.207`, weighted average gap `2.3%–5.3%`. The 90–100% bin has only 9 KOIs, so uncertainty there is wide.
* **Pre-data guess check (70% sure):** Two parts held up and the third only partly — the 5-feature model beat the baseline (+7.8 pp, +0.067 log10 score), `koi_prad` (`-2.69`) was the strongest parameter, and high-confidence bins (`60–100%`) were consistently **overconfident** (e.g., `70–80%`: 74.4% predicted vs. 63.7% actual; `80–90%`: 83.1% vs. 72.7%), but not the low end: `0–10%` was calibrated (2.5% vs. 2.7%).
* **What didn't work:** The 2-feature model beat the baseline in score (`-0.244` vs. `-0.284`) yet *lost* accuracy (`62.7%` vs. `64.0%`) with terrible calibration (`14.5%` average gap). Also, `65.3%` of KOIs stayed in *"I don't know"* because summary statistics alone cannot replace light-curve vetting.

## Sources & AI disclosure
* **Data:** NASA Exoplanet Archive, Kepler Cumulative KOI Table (`https://exoplanetarchive.ipac.caltech.edu/TAP/sync?...`, accessed Dec 22, 2026; public domain).
* **AI use:** Jefferson Conza chose the format, question, 70% pre-data prediction, model design (M2), and star-grouped split (T2), and reviewed the outputs. Antigravity CLI (Google DeepMind) downloaded the CSV, wrote the Python/NumPy scripts, generated the figures, thumbnail, PDF, draft prose, and assembled the 60-second TTS video (Edge TTS `en-US-BrianMultilingualNeural` + `ffmpeg`). Claude Code (Anthropic) checked every number against `results/metrics.json` and corrected wording and font sizes (logged in `AI-NOTES.md`).
