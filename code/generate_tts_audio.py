"""Synthesize 3 neural TTS audio segments via edge-tts, auto-fitting strictly under 60 s."""

import shutil
import asyncio
import json
import subprocess
from pathlib import Path

import edge_tts

WORK = Path("/tmp/kepler_video")
WORK.mkdir(parents=True, exist_ok=True)
FFPROBE = shutil.which("ffprobe") or "ffprobe"
CANDIDATE_VOICES = [
    "en-US-BrianMultilingualNeural",
    "en-US-GuyNeural",
    "en-US-AriaNeural",
    "en-US-ChristopherNeural",
]

SEGMENTS = [
    (
        "seg1",
        "Every dip in a star's light could be an exoplanet, or a false alarm. "
        "Checking costs rare telescope time. "
        "Before touching NASA's Kepler data, I guessed a simple model could help, "
        "though it might be overconfident.",
    ),
    (
        "seg2",
        "I trained a logistic regression on five physical signals using over seven thousand Kepler objects, "
        "locking away twenty percent of stars — never seen during training — as my test set. "
        "The probability highlight is calibration: if the model says eighty percent, "
        "is it right eighty percent of the time? "
        "On the locked test set, accuracy hit seventy-one point eight percent, "
        "beating the sixty-four percent baseline, with estimated planet radius as the strongest negative parameter.",
    ),
    (
        "seg3",
        "Calibration was great overall — a two point six percent average gap — "
        "yet high-confidence bins stayed overconfident, just as I predicted. "
        "Using an \"I don't know\" zone cuts wasted telescope checks from forty percent down to twenty-five.",
    ),
]

PAUSE_BETWEEN = 0.35
END_PAD = 0.50


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            FFPROBE, "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


async def synth_all(voice: str, rate: str) -> dict:
    durations = {}
    for name, text in SEGMENTS:
        out = WORK / f"{name}.mp3"
        comm = edge_tts.Communicate(text=text, voice=voice, rate=rate)
        await comm.save(str(out))
        durations[name] = probe_duration(out)
        await asyncio.sleep(0.4)
    total = sum(durations.values()) + PAUSE_BETWEEN * (len(SEGMENTS) - 1) + END_PAD
    return {"voice": voice, "rate": rate, "pause_between": PAUSE_BETWEEN, "end_pad": END_PAD, "durations": durations, "total_duration": total}


async def main() -> None:
    chosen = None
    last_err = None
    working_voice = None
    for voice in CANDIDATE_VOICES:
        try:
            test_out = WORK / "probe.mp3"
            await edge_tts.Communicate(text="Testing audio.", voice=voice, rate="+5%").save(str(test_out))
            working_voice = voice
            print(f"Working voice found: {voice}")
            break
        except Exception as exc:
            print(f"Voice {voice} failed: {type(exc).__name__}: {exc}")
            last_err = exc
            await asyncio.sleep(0.5)
    if not working_voice:
        raise RuntimeError(f"No edge-tts voice succeeded: {last_err}")

    for rate in ["+5%", "+8%", "+10%", "+12%", "+15%", "+18%", "+22%"]:
        info = await synth_all(working_voice, rate)
        print(f"Rate {rate}: segs={ {k: round(v, 2) for k, v in info['durations'].items()} } total={info['total_duration']:.2f}s")
        chosen = info
        if info["total_duration"] <= 58.5:
            break
    if chosen["total_duration"] > 59.5:
        raise RuntimeError(f"Audio too long even at max rate: {chosen['total_duration']:.2f}s")
    (WORK / "timings.json").write_text(json.dumps(chosen, indent=2), encoding="utf-8")
    print("Saved timings:", WORK / "timings.json")


if __name__ == "__main__":
    asyncio.run(main())
