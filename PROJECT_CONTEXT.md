# Project context: how to continue this project

> Handoff notes for Jefferson and for any AI assistant (Claude Code, Antigravity CLI…)
> that continues this project in a new session. Last updated: 2026-12-25.
> Read this file first, then `README.md`.

---

## 1. What this project is

Final project for *Probability for AI*, a free online course taught by Stanford
instructors (Fall 2026), by Jefferson Alfredo Conza-Fajardo. The course is over:
certificate earned on 2026-12-22 (27/27); the project was submitted
the same day and is in the course's verification queue (a gold star appears on the
certificate once it is verified).

**Question:** can a logistic regression on five physical transit signals from NASA's
Kepler mission give **calibrated** probabilities to decide where to spend telescope
time, and can an "I don't know" zone save follow-up observations?

**Model:** each object is a Bernoulli trial, P(planet | x) = σ(θ₀ + Σ θⱼxⱼ), where xⱼ is
the log₁₀ of period, duration, depth, radius and SNR, standardized with
**training-set** statistics only; parameters by gradient ascent on the average log₁₀
likelihood (the **score**). Locked test set: 80/20 split **by host star**, seed 2026.

---

## 2. Where everything lives

| What | Where |
|---|---|
| This repository (public) | <https://github.com/JeffersonConza/kepler-exoplanet-calibration> |
| Live interactive demo | <https://jeffersonconza.github.io/pai/kepler/> (English by default; `?lang=es` gives Spanish; follows the site's light/dark theme) |
| Project page on the personal site | <https://jeffersonconza.github.io/projects/kepler-exoplanetas-calibracion/> and <https://jeffersonconza.github.io/en/projects/kepler-exoplanet-calibration/> |
| Personal site source | separate **private** repository (`JeffersonConza.github.io`, Astro); the demo is a static copy in its `public/pai/kepler/` |
| Original course workspace | separate **private** repository; keeps the detailed AI log (`AI-NOTES.md`) and the course's starter files, which must not be published here |

### Repository map

| Path | Contents |
|---|---|
| `code/kepler_analysis.py` | Cleaning, star-grouped split, training, locked-test evaluation, bootstrap, calibration, "I don't know" rule → `results/metrics.json`, `data/train.csv`, `data/locked_test.csv`, figures |
| `code/predict_candidates.py` / `code/evaluate_candidates.py` | Frozen predictions for the CANDIDATE objects / scoring them later (`--report` writes Markdown) |
| `code/export_app_data.py` | Builds `app/keplerData.json` for the website (presets, test points, metrics) |
| `code/collect_licenses.py` | Writes `dist/THIRD_PARTY_LICENSES.txt` after a website build |
| `code/build_writeup_pdf.py`, `make_thumbnail.py`, `make_video_slides.py`, `generate_tts_audio.py`, `assemble_video.py` | Writeup PDF, thumbnail and video |
| `app/` | React + Recharts website (`App.tsx`, `App.css`, `keplerData.json`) |
| `data/` | Raw NASA table (frozen copy, 2026-12-22) and the train / locked-test split |
| `results/` | `metrics.json` (**source of truth for every number**), candidate predictions and summary |
| `reports/` | Monthly status of the frozen predictions (`candidate_status.md`, `history/`, `last_checked.txt`) |
| `tests/` | `smoke_test.py` (browser test of the website), `check_metrics.py` (reproducibility) |
| `.github/workflows/` | `test-app.yml`, `reproduce-analysis.yml`, `check-candidates.yml` |
| `writeup/`, `video/`, `thumbnail/` | Writeup (PDF, Markdown source, figures), video and script, thumbnail. The PDF, the MP4 and the PNG thumbnail are byte-identical to the files submitted to the course (tag `course-submission`); `video/VIDEO-SCRIPT.md` was rewritten later without course template text |
| `PREDICTION.md`, `CANDIDATE_PREDICTIONS.md`, `SOURCES.md`, `AI_USE.md`, `CITATION.cff`, `README.es.md` | Pre-data guess, frozen predictions, sources, AI disclosure, citation, Spanish summary |

---

## 3. Key numbers (from `results/metrics.json`)

Locked test set: 1,465 objects. Clean data: 7,327 (2,746 CONFIRMED, 4,581 FALSE
POSITIVE) out of 9,564; excluded 1,977 CANDIDATE and 260 rows with missing or
non-positive values.

| Model | Score (log₁₀) | Accuracy (0.50) | Average gap |
|---|---:|---:|---:|
| Baseline | −0.284 | 64.0% | — |
| 2-feature | −0.244 | 62.7% | 14.5% |
| 5-feature | −0.217 | 71.8% | 2.6% |

Bootstrap 95%: accuracy 69.5%–74.2%, score −0.228 to −0.207, average gap
**2.3%–5.3%** (not 5.4%: that rounding mistake was made and fixed once).
"I don't know" rule (0.20 / 0.80): wasted checks 40.3% → 24.5%; discard zone 96.3%
false positives; 94.1% accuracy on 508 decided objects; 65.3% stay in "I don't know".
Strongest parameter: radius, θ = −2.69.

**Always check a number against `results/metrics.json` before writing it anywhere.**

---

## 4. Rules to keep

### Science and honesty
- **The locked test set has already been opened.** Do not tune or compare new models
  on it. Select any new model with cross-validation **inside the training set**, write
  a guess with a certainty before looking ("I'm 70% sure that…"), and use future
  NASA resolutions of the candidates as the real test.
- **Never edit `results/candidate_predictions.csv`.** Its SHA-256
  (`3d7a8a34…5240`) is recorded in `CANDIDATE_PREDICTIONS.md` and checked by
  `evaluate_candidates.py`. New model versions get **new** files, frozen separately.
- **Do not hand-edit `app/keplerData.json`.** Change `code/export_app_data.py` and
  regenerate, or the change is lost on the next export.
- Course vocabulary: "parameter" (never "knob"); **score** = average log₁₀
  likelihood; "calibrated / overconfident / underconfident"; the only calibration
  number is the **average gap**.
- Jefferson makes the big decisions (questions, guesses, model choices, what results
  mean). Offer two or three options and let him pick; never write a guess for him.
- Keep `AI_USE.md` honest and up to date: who did what, for every AI tool.

### Publication
- Do not publish course material (course PDFs, templates, starter-bundle files,
  section or Build solutions), the submission receipt, or the detailed private AI log.
- Describe the course as "a free online course taught by Stanford instructors";
  never "a Stanford University certificate". No Stanford logos.
- The video's narration is an AI voice (Microsoft Edge TTS): say so, and keep the
  video out of the CC BY license (code MIT; writeup, figures and text CC BY 4.0).
- Acknowledge the NASA Exoplanet Archive wherever the data is shown.
- Never put personal data (email, local paths, personal photos) in this public repo.

### Git
- Add files by name (no `git add .`), review the diff, and commit only when Jefferson
  asks. The personal site has stricter rules: commits follow its three-step protocol
  ("Revisa los cambios realizados" → "Revisa nuevamente los cambios realizados" →
  "Realiza el commit"), and assistants push there only when Jefferson asks explicitly,
  after the commit and with `npm run build` ending in exit code 0 (never `--force`).

---

## 5. How to work on it

```bash
pip install -r requirements.txt                  # Python 3.13, pinned versions
python3 code/kepler_analysis.py                  # reproduces metrics.json, the split and the figures bit for bit
python3 code/export_app_data.py                  # refresh app/keplerData.json
npm ci && npm run dev                            # website preview (add ?lang=es)
npm run build && python3 code/collect_licenses.py
python3 -m http.server 8000 --directory dist &
python3 tests/smoke_test.py http://127.0.0.1:8000/   # must print "ok" for 3 cases
```

**Deploying the demo to the personal site:** build here, then replace the site's
`public/pai/kepler/` with the contents of `dist/` (delete the old
`assets/index-*.js|css`, whose names change on every build), run the site's
`npm run verify` and `npm run build` (exit code 0), and follow the site's commit
protocol. Push the site only when Jefferson asks for it explicitly.

### Environment notes
- `node_modules` contains platform-specific build tools. Build from **one**
  environment (Windows *or* WSL). A "Cannot find module @rollup/rollup-…" error
  means it was installed on the other one: delete `node_modules` and run `npm ci`.
- The personal site (Astro) needs Node ≥ 22.12. If the local Node is older, build it
  with `npx -y -p node@22 -- node node_modules/astro/bin/astro.mjs build`.

---

## 6. Lessons learned (do not repeat)

- **Preact breaks this app.** Aliasing React to `preact/compat` made Recharts throw
  "Cannot assign to read only property '__'" and every slider, preset and threshold
  stopped responding, although the page still rendered. Keep React. The browser
  smoke test now catches this.
- Captions must not name colors that the theme can change; describe bars by
  direction (right pushes toward CONFIRMED, left toward FALSE POSITIVE).
- Two independent reviews (Claude Code and Antigravity CLI) caught the 5.3% vs 5.4%
  rounding error. A second reviewer is worth it before publishing numbers.
- GitHub disables scheduled workflows after 60 days without activity; the monthly
  check commits `reports/last_checked.txt` to stay alive.

---

## 7. State on 2026-12-25

Committed and pushed:
- Frozen predictions, monthly check and publication cleanup (up to `e33df22`).
- Bilingual (English/Spanish) website that follows the site's light/dark theme, with
  React (Preact was tried and removed, see §6) and the slate-blue color for negative
  bars. The same build is live on the personal site (site commit `d0f6ac8`).
- `tests/`, `test-app.yml`, `reproduce-analysis.yml`, pinned `requirements.txt`,
  `CITATION.cff`, `README.es.md`, README sections (badges, tests, citation,
  course-submission tag), `AI_USE.md` (including who built the bilingual/theme
  version), this file, and unused dependencies removed from `package.json`.
- Annotated tag `course-submission` on `cf0e628`.

Open points:
- Zenodo DOI: Jefferson signs in at zenodo.org with GitHub, enables this repository,
  then creates a GitHub release `v1.0` (the release must come after enabling Zenodo).
- Complete the repository's "About" box on GitHub (description, demo link, topics).

---

## 8. Roadmap (ideas not started)

1. **Cost-based decision rule:** choose the thresholds by expected value (cost of a
   telescope check vs value of not missing a planet), with a slider in the app.
2. **Extrapolation warning** in the app when sliders leave the training range, and
   calibration split by SNR (candidates have median SNR 11 vs 31 in training).
3. **Bootstrap intervals for each parameter θ**, shown as error bars.
4. **Model v2 vs v1, raced in public:** recalibration of high probabilities, extra
   non-leaking features (impact parameter, equilibrium temperature, stellar values;
   check they exist in the table), maybe a small neural network; chosen by
   cross-validation on the training set; freeze v2 predictions on the same 1,872
   candidates with Jefferson's written guess; extend the monthly check to compare.
5. "Planet or false positive?" guessing game in the app.
6. Blog article on the personal site: "Is 80% really 80%?" (site editorial rules apply).
7. Add the certificate to the site's About page; complete the repository's "About"
   (description, demo link, topics).
