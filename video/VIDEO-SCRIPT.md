# Video script (60 seconds)

Narration of [`kepler_project_60s.mp4`](kepler_project_60s.mp4) (53.7 s). The voice
is AI-generated with Microsoft Edge TTS (`en-US-BrianMultilingualNeural`) by
`code/generate_tts_audio.py`; the slides come from `code/make_video_slides.py`
and are assembled with `ffmpeg` by `code/assemble_video.py`.

| Seconds | Part | Words | What to show on screen |
| --- | --- | --- | --- |
| 0 to 15 | Why it's interesting | 35 | Show `thumbnail/kepler_thumbnail.png` |
| 15 to 40 | The probability highlight | 61 | Show Page 2 **Figure 2** (calibration curve + "I don't know" rule) |
| 40 to 60 | Results | 53 | Show Page 1 **Figure 1** then Page 2 **Figure 2** |

## Narration (149 words)

```text
Every dip in a star's light could be an exoplanet, or a false alarm. Checking costs rare telescope time. Before touching NASA's Kepler data, I guessed a simple model could help, though it might be overconfident.

I trained a logistic regression on five physical signals using over seven thousand Kepler objects, locking away twenty percent of stars — never seen during training — as my test set. The probability highlight is calibration: if the model says eighty percent, is it right eighty percent of the time?

On the locked test set, accuracy hit seventy-one point eight percent, beating the sixty-four percent baseline, with estimated planet radius as the strongest negative parameter. Calibration was great overall — a two point six percent average gap — yet high-confidence bins stayed overconfident, just as I predicted. Using an "I don't know" zone cuts wasted telescope checks from forty percent down to twenty-five.
```
