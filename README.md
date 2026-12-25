# Can Logistic Regression Hunt Exoplanets?

[![Test website](https://github.com/JeffersonConza/kepler-exoplanet-calibration/actions/workflows/test-app.yml/badge.svg)](https://github.com/JeffersonConza/kepler-exoplanet-calibration/actions/workflows/test-app.yml)
[![Reproduce analysis](https://github.com/JeffersonConza/kepler-exoplanet-calibration/actions/workflows/reproduce-analysis.yml/badge.svg)](https://github.com/JeffersonConza/kepler-exoplanet-calibration/actions/workflows/reproduce-analysis.yml)
[![Check frozen candidate predictions](https://github.com/JeffersonConza/kepler-exoplanet-calibration/actions/workflows/check-candidates.yml/badge.svg)](https://github.com/JeffersonConza/kepler-exoplanet-calibration/actions/workflows/check-candidates.yml)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25624621.svg)](https://doi.org/10.5281/zenodo.25624621)

**Calibrated probabilities on 7,327 real NASA Kepler objects, and when to say "I don't know".**

Final project for *Probability for AI*, a free online course taught by Stanford
instructors (Fall 2026), by **Jefferson Alfredo Conza-Fajardo**.
*Resumen en español: [`README.es.md`](README.es.md).*

![Thumbnail](thumbnail/kepler_thumbnail.png)

- 🌐 **Interactive website:** <https://jeffersonconza.github.io/pai/kepler/>
  (live simulator, calibration explorer and an adjustable "I don't know" rule; English and Spanish)
- 📄 **Two-page writeup:** [`writeup/Kepler_Exoplanets_Calibration_Writeup.pdf`](writeup/Kepler_Exoplanets_Calibration_Writeup.pdf)
- 🎬 **60-second video:** [`video/kepler_project_60s.mp4`](video/kepler_project_60s.mp4) (narrated with an AI voice)
- 🔮 **Follow-up:** [frozen predictions for 1,872 unresolved candidates](CANDIDATE_PREDICTIONS.md), to be scored when NASA resolves them
- 📊 **Monthly automatic check:** [`reports/candidate_status.md`](reports/candidate_status.md), updated on day 1 of each month by a GitHub workflow that downloads the current NASA table

## The question

Telescope time is scarce. When NASA's Kepler mission flags a dip in a star's
light, is it a planet or a false positive? A model that only says "planet" or
"not planet" is not enough: to decide where to point a telescope, we need
probabilities we can trust. **Can a simple logistic regression on five physical
transit signals give calibrated probabilities, and can an "I don't know" zone
save follow-up time?**

## Guess before looking at the data

Written in [`PREDICTION.md`](PREDICTION.md) before downloading anything:
*70% sure* that a 5-feature model would clearly beat the baseline, that planet
radius would be the strongest negative parameter, and that probabilities would
be slightly overconfident at the extremes.

## Data

NASA Exoplanet Archive, Kepler cumulative KOI table: 9,564 objects. I kept the
ones NASA labels CONFIRMED (2,746) or FALSE POSITIVE (4,581), dropped 1,977
CANDIDATE rows and 260 rows with missing or non-positive values, and excluded
columns that leak the answer (`koi_score`, `koi_fpflag_*`). See
[`SOURCES.md`](SOURCES.md).

## Model

Each object is a Bernoulli trial: planet (1) or false positive (0), with

P(planet | x) = σ(θ₀ + θ₁x₁ + … + θ₅x₅)

where each xⱼ is the log₁₀ of a physical signal (orbital period, transit
duration, transit depth, planet radius, signal-to-noise), standardized with
**training-set** statistics only. Parameters were found by gradient ascent on
the average log₁₀ likelihood (the **score**). I compared a baseline (intercept
only), a 2-feature model (radius, SNR) and the 5-feature model.

**Locked test set:** 80/20 split **by host star** (seed 2026), so planets of the
same star never appear on both sides. 1,465 objects were locked away and opened
once, at the end.

## Results (locked test set, 1,465 objects)

| Model | Score (avg log₁₀ likelihood) | Accuracy at 0.50 | Average gap |
|---|---:|---:|---:|
| Baseline | −0.284 | 64.0% | — |
| 2-feature | −0.244 | 62.7% | 14.5% |
| **5-feature** | **−0.217** | **71.8%** | **2.6%** |

95% bootstrap intervals for the 5-feature model (1,000 resamples): accuracy
69.5%–74.2%, score −0.228 to −0.207, average gap 2.3%–5.3%.

**"I don't know" rule** (discard if P ≤ 0.20, point the telescope if P ≥ 0.80):
wasted follow-up checks fall from 40.3% (deciding at 0.50) to 24.5%; the discard
zone is 96.3% false positives; accuracy on the 508 decided objects is 94.1%.

![Calibration and policy](writeup/fig2_calibration_and_policy.png)

## How sure am I, and what didn't work

- My guess mostly held up: the model beat the baseline, and radius was the
  strongest parameter (θ = −2.69). Overconfidence showed up only at the high end
  (60–100%); the 0–10% bin was calibrated.
- The 2-feature model improved the score but **lost** accuracy against the
  baseline, and was badly calibrated.
- 65.3% of objects stay in "I don't know": five summary numbers cannot replace
  checking the shape of the light curve.
- Only 9 test objects fell in the 90–100% bin, so that part of the curve is uncertain.

## Run it yourself

```bash
pip install -r requirements.txt
python3 code/kepler_analysis.py       # split, train, evaluate -> results/metrics.json + figures
python3 code/predict_candidates.py    # frozen predictions for the CANDIDATE objects
python3 code/export_app_data.py       # data for the website -> app/keplerData.json
npm ci && npm run dev                 # website preview (React + Recharts; add ?lang=es for Spanish)
npm run build && python3 code/collect_licenses.py   # dist/ + third-party license notices
```

Use one environment for the website: `node_modules` holds platform-specific
build tools, so if you install it on Windows, build on Windows (and the same
for Linux/WSL). If the build complains about a missing `@rollup/rollup-…`
module, delete `node_modules` and run `npm ci` again in the environment you use.

## Tests

Three GitHub workflows keep the project honest:

- **Test website** builds the app and opens it in headless Chromium (English and
  Spanish, light and dark, phone size) to check that it renders and that the
  sliders, presets and "I don't know" thresholds respond (`tests/smoke_test.py`).
- **Reproduce analysis** re-runs `code/kepler_analysis.py` from the raw NASA table
  and checks the same split and the same `results/metrics.json`
  (`tests/check_metrics.py`).
- **Check frozen candidate predictions** scores the frozen predictions every month.

To run the website test locally:

```bash
npm run build
python3 -m http.server 8000 --directory dist &
python3 -m playwright install chromium
python3 tests/smoke_test.py http://127.0.0.1:8000/
```

The writeup PDF (`code/build_writeup_pdf.py`), thumbnail (`code/make_thumbnail.py`)
and video (`code/make_video_slides.py`, `code/generate_tts_audio.py`,
`code/assemble_video.py`, which need `ffmpeg`) can be rebuilt too.

## Use of AI

I used Antigravity CLI and Claude Code. The question, the guess, the model
comparison, the locked test split and the final review are mine; the AI tools
wrote most of the code and drafts. Details in [`AI_USE.md`](AI_USE.md).

## Version submitted to the course

The git tag [`course-submission`](https://github.com/JeffersonConza/kepler-exoplanet-calibration/tree/course-submission)
marks the first public commit: the writeup PDF, video, thumbnail and analysis
as submitted to the course, plus the frozen candidate predictions. Later commits
improve the website and the tooling; the analysis and its results are unchanged.

## How to cite

See [`CITATION.cff`](CITATION.cff) (GitHub shows it as "Cite this repository").
The project is archived on Zenodo: cite all versions with
[10.5281/zenodo.25624621](https://doi.org/10.5281/zenodo.25624621), or this exact
release (v1.0) with [10.5281/zenodo.25624622](https://doi.org/10.5281/zenodo.25624622).

## License

Code: [MIT](LICENSE). Writeup, figures and text: CC BY 4.0. Video: shared for
viewing only, not under CC BY, because its narration was generated with
Microsoft Edge TTS. Data: NASA Exoplanet Archive (public domain; please
acknowledge the archive). The website bundles open-source packages listed in
`THIRD_PARTY_LICENSES.txt` (made by `code/collect_licenses.py`).

*This research has made use of the NASA Exoplanet Archive, which is operated by
the California Institute of Technology, under contract with the National
Aeronautics and Space Administration under the Exoplanet Exploration Program.*
