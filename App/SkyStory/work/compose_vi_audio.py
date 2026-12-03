"""Render a Vietnamese Sky Stories audio track without narrating music-only tails.

The source mix is kept as a bed. During speech windows the centered English mix is
reduced and its stereo side information is retained, then the translated TTS is
placed at the original Whisper timestamps. The output is streamed directly to AAC
so a five-hour WAV is never written to disk.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import wave
from pathlib import Path

import numpy as np


RATE = 48_000
CHUNK_SECONDS = 2
CHUNK_FRAMES = RATE * CHUNK_SECONDS


def duration_seconds(path: Path) -> float:
    raw = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        text=True,
    ).strip()
    return float(raw)


def read_voice(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as handle:
        if handle.getframerate() != RATE or handle.getnchannels() != 1 or handle.getsampwidth() != 2:
            raise ValueError(f"Unexpected TTS format: {path}")
        return np.frombuffer(handle.readframes(handle.getnframes()), dtype="<i2").astype(np.float32)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source")
    parser.add_argument("segments_json")
    parser.add_argument("segments_dir")
    parser.add_argument("output_m4a")
    parser.add_argument("--bitrate", default="96k")
    args = parser.parse_args()

    source = Path(args.source)
    segment_dir = Path(args.segments_dir)
    output = Path(args.output_m4a)
    data = json.loads(Path(args.segments_json).read_text(encoding="utf-8"))
    segments = sorted(data["segments"], key=lambda item: (item["start"], item["id"]))
    total_duration = duration_seconds(source)

    voices: list[tuple[int, int, np.ndarray]] = []
    missing: list[int] = []
    for segment in segments:
        path = segment_dir / f"{int(segment['id']):04d}.wav"
        if not path.exists():
            missing.append(int(segment["id"]))
            continue
        start = max(0, int(round(float(segment["start"]) * RATE)))
        audio = read_voice(path)
        voices.append((start, start + len(audio), audio))
    if missing:
        raise FileNotFoundError(f"Missing TTS segments: {missing[:10]} (total {len(missing)})")

    output.parent.mkdir(parents=True, exist_ok=True)
    decoder = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(source), "-ar", str(RATE), "-ac", "2", "-f", "s16le", "pipe:1"],
        stdout=subprocess.PIPE,
    )
    encoder = subprocess.Popen(
        ["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "pipe:0", "-c:a", "aac", "-b:a", args.bitrate, "-movflags", "+faststart", str(output)],
        stdin=subprocess.PIPE,
    )

    frame_cursor = 0
    voice_index = 0
    total_frames = int(round(total_duration * RATE))
    try:
        while frame_cursor < total_frames:
            expected = min(CHUNK_FRAMES, total_frames - frame_cursor)
            raw = decoder.stdout.read(expected * 4)
            if not raw:
                break
            original = np.frombuffer(raw, dtype="<i2").astype(np.float32).reshape(-1, 2)
            n = len(original)
            chunk_start = frame_cursor
            chunk_end = frame_cursor + n
            mixed = original.copy()

            # Keep the broad stereo bed outside narration. Inside narration, use
            # only the stereo side component so the centered English voice is
            # cancelled instead of merely turned down under the Vietnamese dub.
            for segment in segments:
                start = int(round(float(segment["start"]) * RATE))
                end = int(round(float(segment["end"]) * RATE))
                left = max(0, start - chunk_start)
                right = min(n, end - chunk_start)
                if right <= left:
                    continue
                window = original[left:right]
                side = np.column_stack(((window[:, 0] - window[:, 1]) * 0.5, (window[:, 1] - window[:, 0]) * 0.5))
                mixed[left:right] = side

            while voice_index < len(voices) and voices[voice_index][1] <= chunk_start:
                voice_index += 1
            scan = voice_index
            while scan < len(voices) and voices[scan][0] < chunk_end:
                start, end, voice = voices[scan]
                left = max(0, start - chunk_start)
                right = min(n, end - chunk_start)
                if right > left:
                    voice_left = max(0, chunk_start - start)
                    voice_right = voice_left + (right - left)
                    mono = voice[voice_left:voice_right]
                    mixed[left:right, 0] += mono
                    mixed[left:right, 1] += mono
                scan += 1

            np.clip(mixed, -32768, 32767).astype("<i2").tofile(encoder.stdin)
            frame_cursor += n
            if frame_cursor % (RATE * 60) < n:
                print(f"processed {frame_cursor / RATE / 60:.1f} min / {total_duration / 60:.1f} min", flush=True)
    finally:
        decoder.stdout.close()
        decoder.wait()
        encoder.stdin.close()
        encoder.wait()
    if decoder.returncode != 0 or encoder.returncode != 0:
        raise SystemExit(f"ffmpeg failed: decoder={decoder.returncode}, encoder={encoder.returncode}")
    print(f"Wrote {output} ({output.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
