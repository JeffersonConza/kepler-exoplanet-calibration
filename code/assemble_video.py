"""Assemble the 3 slides and TTS audio segments into a 1280x720 H.264/AAC MP4 (<= 60 s)."""

import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK = Path("/tmp/kepler_video")
FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE = shutil.which("ffprobe") or "ffprobe"

OUT_VIDEO = ROOT / "video" / "kepler_project_60s.mp4"


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True)


def main() -> None:
    info = json.loads((WORK / "timings.json").read_text(encoding="utf-8"))
    d1 = info["durations"]["seg1"]
    d2 = info["durations"]["seg2"]
    d3 = info["durations"]["seg3"]
    pause = info["pause_between"]
    end_pad = info["end_pad"]

    # Slide durations match audio + natural pauses (sum == total_duration)
    s1 = d1 + pause
    s2 = d2 + pause
    s3 = d3 + end_pad
    total = s1 + s2 + s3
    print(f"Slide durations: s1={s1:.2f}s, s2={s2:.2f}s, s3={s3:.2f}s | total={total:.2f}s")

    # 1. Build clean concatenated AAC audio with exact silent gaps (48 kHz mono->stereo)
    audio_m4a = WORK / "narration.m4a"
    delay2_ms = int(round(s1 * 1000))
    delay3_ms = int(round((s1 + s2) * 1000))
    af = (
        f"[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a1];"
        f"[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay={delay2_ms}|{delay2_ms}[a2];"
        f"[2:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay={delay3_ms}|{delay3_ms}[a3];"
        f"[a1][a2][a3]amix=inputs=3:normalize=0:duration=longest,apad=whole_dur={total:.3f}[aout]"
    )
    run([
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-i", str(WORK / "seg1.mp3"),
        "-i", str(WORK / "seg2.mp3"),
        "-i", str(WORK / "seg3.mp3"),
        "-filter_complex", af,
        "-map", "[aout]",
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
        str(audio_m4a),
    ])

    # 2. Build 1280x720 30 fps H.264 video with smooth 0.4s crossfade transitions
    xf = 0.40
    # Offset where transition starts (accounts for slight overlap so slide transitions stay aligned)
    v_filter = (
        f"[0:v]fps=30,scale=1280:720,format=yuv420p,setsar=1[v0];"
        f"[1:v]fps=30,scale=1280:720,format=yuv420p,setsar=1[v1];"
        f"[2:v]fps=30,scale=1280:720,format=yuv420p,setsar=1[v2];"
        f"[v0][v1]xfade=transition=fade:duration={xf}:offset={s1 - xf / 2:.3f}[v01];"
        f"[v01][v2]xfade=transition=fade:duration={xf}:offset={s1 + s2 - xf / 2:.3f}[vout]"
    )
    OUT_VIDEO.parent.mkdir(parents=True, exist_ok=True)
    run([
        FFMPEG, "-y", "-hide_banner", "-loglevel", "error",
        "-loop", "1", "-t", f"{s1 + xf / 2:.3f}", "-i", str(WORK / "slide1.png"),
        "-loop", "1", "-t", f"{s2 + xf:.3f}", "-i", str(WORK / "slide2.png"),
        "-loop", "1", "-t", f"{s3 + xf / 2:.3f}", "-i", str(WORK / "slide3.png"),
        "-i", str(audio_m4a),
        "-filter_complex", v_filter,
        "-map", "[vout]", "-map", "3:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-t", f"{total:.3f}",
        "-movflags", "+faststart",
        str(OUT_VIDEO),
    ])

    size_mb = OUT_VIDEO.stat().st_size / (1024 * 1024)
    print(f"Built video: {OUT_VIDEO} ({size_mb:.2f} MB)")

    # Verify with ffprobe
    probe = subprocess.check_output(
        [
            FFPROBE, "-v", "error",
            "-show_entries", "format=format_name,duration,size:stream=codec_name,codec_type,width,height,pix_fmt,sample_rate,channels",
            "-of", "json",
            str(OUT_VIDEO),
        ],
        text=True,
    )
    print(probe)


if __name__ == "__main__":
    main()
