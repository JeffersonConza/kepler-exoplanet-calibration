# Your 60-second video

If you're under 18, don't make a video.

Sixty seconds is about 140–150 spoken words. Here is your timed script (**149 spoken words**):

| Seconds | Part | Words | What to show on screen |
| --- | --- | --- | --- |
| 0 to 15 | Why it's interesting | 35 | Show `thumbnail/kepler_thumbnail.png` |
| 15 to 40 | The probability highlight | 61 | Show Page 2 **Figure 2** (calibration curve + "I don't know" rule) |
| 40 to 60 | Results | 53 | Show Page 1 **Figure 1** then Page 2 **Figure 2** |

## Plain-text reading script (149 words — ~60 seconds at natural pace)

```text
Every dip in a star's light could be an exoplanet, or a false alarm. Checking costs rare telescope time. Before touching NASA's Kepler data, I guessed a simple model could help, though it might be overconfident.

I trained a logistic regression on five physical signals using over seven thousand Kepler objects, locking away twenty percent of stars — never seen during training — as my test set. The probability highlight is calibration: if the model says eighty percent, is it right eighty percent of the time?

On the locked test set, accuracy hit seventy-one point eight percent, beating the sixty-four percent baseline, with estimated planet radius as the strongest negative parameter. Calibration was great overall — a two point six percent average gap — yet high-confidence bins stayed overconfident, just as I predicted. Using an "I don't know" zone cuts wasted telescope checks from forty percent down to twenty-five.
```

## Recording tips
- Leave the detailed methods (data cleaning, standardization, gradient ascent, bootstrap CIs) for the 2-page PDF writeup.
- Camera can stay off! Screen-share the thumbnail + PDF figures while reading naturally.
- Upload an MP4, WebM, or MOV file of **60 seconds or less** (and ≤ 250 MB) on the submit form, or record directly in the browser on <https://pai.stanford.edu/pai1/finalproject>.
