# How AI was used in this project

The course allows AI for any part of the project, as long as the use is
described honestly. This is a summary of the detailed log I kept while working.

## What I (Jefferson) did and decided

- Chose the research question and the deliverable format.
- Chose the guess before looking at the data (70% sure) and approved
  `PREDICTION.md` before any data was downloaded.
- Chose the model comparison (baseline, 2-feature, 5-feature) and the locked
  test split (80/20, grouped by host star, seed 2026).
- Chose the final thumbnail and the AI-narrated video, reviewed the outputs and
  submitted the project.
- Asked for the follow-up predictions on the unresolved candidates.

## Antigravity CLI

- Wrote `PREDICTION.md` from my choices, before the data download.
- Downloaded the NASA Exoplanet Archive table, wrote and ran
  `code/kepler_analysis.py` (training, locked test, bootstrap, calibration,
  "I don't know" rule).
- Made the figures, the thumbnail, the two-page PDF and the first drafts of the text.
- Made the video: slides, narration with an AI voice (Microsoft Edge TTS,
  `en-US-BrianMultilingualNeural`) and assembly with `ffmpeg`. **The voice in
  the video is not my own.**
- Built the React + Recharts website in `app/`.
- Translated the website interface into Spanish (`app/App.tsx`, selected with
  `?lang=es`), with Spanish number formatting.

## Claude Code

- Audited every number in the writeup, video script, website and data file
  against `results/metrics.json`, and fixed wording (for example, softening
  "all three parts held up" to "two parts held up and the third only partly").
- Checked the course rules: text size in the PDF, and accessibility on the
  website (text size, contrast, labels, keyboard use).
- Wrote `code/predict_candidates.py` and `code/evaluate_candidates.py`,
  `CANDIDATE_PREDICTIONS.md`, the monthly GitHub Actions workflow
  (`.github/workflows/check-candidates.yml`), and packaged this public
  repository.
- Adapted the website to the personal site's light/dark palette (`app/App.css`),
  added the back link, the language switch, the page metadata and the script that
  applies the saved theme and language before the first paint (`index.html`).
- Reviewed the bilingual light/dark version of the website in a headless browser,
  found that switching React for Preact broke every interactive part, went back to
  React, gave the negative bars their own color and described them by direction.
- Added the browser smoke test, the analysis reproducibility check, pinned
  versions, `CITATION.cff` and the Spanish summary `README.es.md`.
