#!/usr/bin/env python3
"""Safe audio mixer template: voice-over + optional SFX/ambience. BGM is intentionally unsupported."""
from pathlib import Path
import subprocess
import wave
import os
import numpy as np

VOICE_FILE = os.environ.get("VOICE_FILE", "voice.mp3")
OUTPUT_FILE = os.environ.get("OUTPUT_FILE", "mix_raw.wav")
SAMPLE_RATE = 48000
# Add only specific SFX/ambience clips when needed. Times are seconds from the start of the VO.
# Example: {"file": "sfx/footsteps.wav", "start": 1.25, "gain": 0.18}
# Every SFX event automatically ducks under audible VO; there is no bypass.
SFX_EVENTS = [{"file": "sfx/washer.wav", "start": 14.9, "gain": 0.35}]
DUCK_GAIN = 0.25
DUCK_THRESHOLD = 0.012
DUCK_BLOCK_MS = 10


def decode_audio(path: str) -> np.ndarray:
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"Audio file not found: {p}")
    cmd = ["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-acodec", "pcm_f32le", "-ar", str(SAMPLE_RATE), "-ac", "2", "-"]
    result = subprocess.run(cmd, capture_output=True)
    if result.returncode != 0 or not result.stdout:
        detail = result.stderr.decode("utf-8", errors="replace")[-1200:]
        raise RuntimeError(f"Unable to decode {p}: {detail}")
    samples = np.frombuffer(result.stdout, dtype=np.float32)
    if samples.size % 2:
        samples = samples[:-1]
    return samples.reshape(-1, 2).copy()


def voice_duck(reference: np.ndarray) -> np.ndarray:
    block = max(1, int(SAMPLE_RATE * DUCK_BLOCK_MS / 1000))
    count = int(np.ceil(len(reference) / block))
    rms = np.zeros(count, dtype=np.float32)
    for i in range(count):
        chunk = reference[i * block:(i + 1) * block]
        rms[i] = float(np.sqrt(np.mean(chunk * chunk))) if chunk.size else 0.0
    target = np.where(rms >= DUCK_THRESHOLD, DUCK_GAIN, 1.0).astype(np.float32)
    # Smooth attack/release over roughly 90 ms to avoid audible gain steps.
    kernel = np.ones(9, dtype=np.float32) / 9.0
    padded = np.pad(target, (len(kernel) // 2, len(kernel) // 2), mode="edge")
    smooth = np.convolve(padded, kernel, mode="valid")
    return np.repeat(smooth, block)[:len(reference)]


def main() -> None:
    voice = decode_audio(VOICE_FILE)
    if not len(voice):
        raise ValueError("Voice-over file contains no decoded samples.")
    mix = voice.copy()
    for event in SFX_EVENTS:
        clip = decode_audio(event["file"])
        start = max(0.0, float(event.get("start", 0.0)))
        gain = max(0.0, float(event.get("gain", 0.2)))
        offset = int(round(start * SAMPLE_RATE))
        if offset >= len(mix):
            continue
        count = min(len(clip), len(mix) - offset)
        duck = voice_duck(voice[offset:offset + count])
        mix[offset:offset + count] += clip[:count] * gain * duck[:, None]

    peak = float(np.max(np.abs(mix))) if mix.size else 0.0
    if peak > 0.98:
        mix *= 0.98 / peak
    pcm = (np.clip(mix, -1.0, 1.0) * 32767).astype(np.int16)
    with wave.open(OUTPUT_FILE, "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(SAMPLE_RATE)
        out.writeframes(pcm.tobytes())
    print(f"ok duration={len(pcm) / SAMPLE_RATE:.2f}s output={OUTPUT_FILE}; BGM=disabled")


if __name__ == "__main__":
    main()
