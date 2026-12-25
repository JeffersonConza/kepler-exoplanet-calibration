# Pre-Data Prediction (Locked Before Downloading Data)

**Student:** Jefferson Alfredo Conza-Fajardo  
**Date:** December 22, 2026 (prior to downloading `kepler_koi_cumulative.csv`)  
**Format:** PDF writeup (≤ 2 pages, ≥ 11 pt) + 16:9 thumbnail + 60-second video  

## 1. Research Question
Can a simple logistic regression model trained on observable physical signals from NASA's Kepler mission output well-calibrated probabilities to guide follow-up telescope decisions (confirm / discard / "I don't know")?

## 2. Pre-Data Prediction & Confidence
* **Certainty:** **70% sure**
* **Expected performance & calibration:** The logistic regression model will clearly beat the majority-class baseline on the locked test set, **but its raw probabilities will be slightly overconfident at the extremes**.
* **Expected strongest physical parameter:** **Estimated planet radius (`koi_prad`)**, with a negative push when the apparent radius is very large (since many false positives are giant bodies such as eclipsing binary stars).

## 3. Pre-Committed Model Design (M2)
Compare three models trained solely on the training set (excluding all label-derived / leakage columns such as `koi_score` and `koi_fpflag_*`):
1. **Baseline:** intercept-only model predicting the training-set fraction of `CONFIRMED` planets.
2. **Simple model (2 features):** `log10(koi_prad)` and `log10(koi_model_snr)`.
3. **Full model (5 features):** `log10(koi_period)`, `log10(koi_duration)`, `log10(koi_depth)`, `log10(koi_prad)`, and `log10(koi_model_snr)`.

Training objective: maximize average `log10` likelihood (**score**) via gradient ascent (standardizing features with training-set mean and standard deviation only).

## 4. Pre-Committed Locked Test Split (T2)
* **Split:** **80% training / 20% locked test**, **grouped by host star (`kepid`)** with fixed seed `2026`, so no star appears in both training and test sets.
* **Protocol:** Open the locked test set **once**, after all preprocessing, feature definitions, and parameter training are finalized on the training set.
