# Sources

## Primary Dataset
* **NASA Exoplanet Archive — Kepler Cumulative KOI Table (`cumulative`)**
  * **Publisher:** NASA Exoplanet Science Institute, Caltech / IPAC
  * **Direct TAP query URL (accessed 2026-12-22):**  
    `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+kepid,kepoi_name,koi_disposition,koi_period,koi_duration,koi_depth,koi_prad,koi_model_snr+from+cumulative&format=csv`
  * **Archive page:** https://exoplanetarchive.ipac.caltech.edu/
  * **License / citation policy:** U.S. government / NASA data in the public domain; acknowledge the NASA Exoplanet Archive (operated by California Institute of Technology, under contract with NASA under the Exoplanet Exploration Program).
  * **Columns used:** `kepid` (grouping only, not a feature), `kepoi_name` (ID), `koi_disposition` (`CONFIRMED` / `FALSE POSITIVE` label; `CANDIDATE` rows excluded), `koi_period`, `koi_duration`, `koi_depth`, `koi_prad`, `koi_model_snr`.
  * **Columns excluded to avoid leakage:** `koi_score`, `koi_fpflag_*` (derived from vetting/disposition decisions).

## Course Methodology References
* *Probability for AI* (free online course taught by Stanford instructors, Fall 2026), Weeks 3–4 (Maximum Likelihood, Gradient Ascent, Logistic Regression, Train/Test Split) and Week 6 (Calibration, *Saying "I don't know"*).
