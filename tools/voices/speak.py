"""Speaks the lines of tools/voices/list.mjs with the open Malayalam voice (see CREDITS.md) and saves small mp3 files.
python speak.py <model folder> <lines.json> <public/assets/voice> [threads]     Files that exist already are kept."""
import json, os, subprocess, sys, time
from pathlib import Path
import numpy as np

model, listing, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
sys.path.insert(0, str(model))
from indic_tiny_tts.export.onnx_infer import TinyTTSOnnx  # noqa: E402

winget = Path(os.environ.get("LOCALAPPDATA", ""), "Microsoft/WinGet/Packages")
ffmpeg = os.environ.get("FFMPEG") or next((str(f) for f in winget.glob("Gyan.FFmpeg*/*/bin/ffmpeg.exe")), "ffmpeg")
tts = TinyTTSOnnx.from_pretrained(str(model), threads=int(sys.argv[4]) if len(sys.argv) > 4 else 2)
rate, todo = tts.sample_rate, json.loads(listing.read_text(encoding="utf-8"))
out.mkdir(parents=True, exist_ok=True)
start, index = time.time(), {}
for n, line in enumerate(todo):
    file = out / f"{line['id']}.mp3"
    if not file.exists():
        wav = tts.synthesize(line["text"], voice=line["voice"], speed=min(1.5, max(0.7, line["speed"])), seed=int(line["id"], 36) % 9973)
        loud = np.flatnonzero(np.abs(wav) > 0.012)
        wav = wav[max(0, loud[0] - 700): loud[-1] + 2400]
        # Equally loud for everybody, peaks rounded off as in a raised voice.
        wav = np.tanh(wav * (0.13 / np.sqrt(np.mean(wav[np.abs(wav) > 0.01] ** 2))) * 1.25) / 1.25
        fade = np.linspace(0, 1, 240, dtype=np.float32)
        wav[:240] *= fade
        wav[-240:] *= fade[::-1]
        subprocess.run([ffmpeg, "-v", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-",
                        "-af", "highpass=f=85", "-c:a", "libmp3lame", "-b:a", "40k", str(file)],
                       input=wav.astype(np.float32).tobytes(), check=True)
    if n % 40 == 0:
        print(n, "of", len(todo), round(time.time() - start), "s", flush=True)
known = {line["id"] for line in todo}
print("done", len(known), "lines,", round(sum(f.stat().st_size for f in out.glob("*.mp3")) / 1e6, 2), "MB; no longer used:",
      [f.name for f in out.glob("*.mp3") if f.stem not in known])
