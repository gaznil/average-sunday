"""Generate Kannur Malayalam voice MP3s via Gemini 2.5 Flash TTS and write gemini manifests.

Usage:
  python tools/voices/gemini_speak.py --dry-run <lines.json>
  python tools/voices/gemini_speak.py <lines.json> --out ../../public/assets/voice --workers 4
"""
from __future__ import annotations

import argparse
import base64
import concurrent.futures
import json
import os
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

VALID_VOICES = {
    "puck",
    "charon",
    "fenrir",
    "orus",
    "enceladus",
    "kore",
    "aoede",
    "leda",
    "zephyr",
    "sulafat",
}

DEFAULT_MODEL = "gemini-2.5-flash-preview-tts"
SAMPLE_RATE = 24000
ESTIMATED_BYTES_PER_LINE = 18000


def heard(line: str) -> str:
    return line.split(" | ")[0].split(" · ")[0].split("|")[0].strip()


def recording_for(voice: str, line: str) -> str:
    """Exact FNV-1a base36 hash matching src/people/spoken.ts:recordingFor."""
    h = 0x811C9DC5
    for b in (voice + heard(line)).encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    chars = "0123456789abcdefghijklmnopqrstuvwxyz"
    if h == 0:
        return "0"
    out = []
    while h:
        out.append(chars[h % 36])
        h //= 36
    return "".join(reversed(out))


def find_ffmpeg() -> str:
    env_ff = os.environ.get("FFMPEG")
    if env_ff:
        return env_ff
    which_ff = shutil.which("ffmpeg")
    if which_ff:
        return which_ff
    winget = Path(os.environ.get("LOCALAPPDATA", ""), "Microsoft/WinGet/Packages")
    if winget.exists():
        found = next((str(p) for p in winget.glob("Gyan.FFmpeg*/*/bin/ffmpeg.exe")), None)
        if found:
            return found
    return "ffmpeg"


def load_entries(json_path: Path) -> list[dict]:
    data = json.loads(json_path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError(f"{json_path} must contain a JSON array")
    entries: list[dict] = []
    seen_hashes: set[str] = set()
    for idx, item in enumerate(data):
        if not isinstance(item, dict):
            raise ValueError(f"Entry {idx} is not an object")
        voice = item.get("voice")
        ml = item.get("ml") or item.get("text")
        if voice not in VALID_VOICES:
            raise ValueError(f"Entry {idx} ({item.get('id')}) has invalid voice {voice!r}")
        if not isinstance(ml, str) or not ml.strip():
            raise ValueError(f"Entry {idx} ({item.get('id')}) is missing Malayalam text")
        rec_hash = recording_for(voice, ml)
        if rec_hash in seen_hashes:
            continue
        seen_hashes.add(rec_hash)
        entries.append(
            {
                "slug": item.get("id", rec_hash),
                "hash": rec_hash,
                "voice": voice,
                "scene": item.get("scene", "general"),
                "ml": heard(ml),
                "style": item.get("style", "Natural North Kerala Kannur Malayalam"),
            }
        )
    return entries


def synthesize_pcm(api_key: str, model: str, voice: str, text: str, style: str) -> bytes:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    prompt = (
        f"Speak ONLY this exact Malayalam line naturally in authentic North Kerala Kannur slang. "
        f"Delivery: {style}.\n\n{text}"
    )
    payload = json.dumps(
        {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {
                    "voiceConfig": {
                        "prebuiltVoiceConfig": {"voiceName": voice.capitalize()}
                    }
                },
            },
        }
    ).encode("utf-8")

    delay = 2.0
    for attempt in range(7):
        req = urllib.request.Request(
            url,
            method="POST",
            data=payload,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=35) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            for cand in data.get("candidates", []):
                for part in cand.get("content", {}).get("parts", []):
                    b64 = part.get("inlineData", {}).get("data")
                    if b64:
                        return base64.b64decode(b64)
            raise RuntimeError("No audio inlineData returned")
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", "ignore")
            if exc.code == 429 and ("RequestsPerDay" in err_body or "free_tier_requests" in err_body):
                raise RuntimeError(f"Daily quota exhausted (HTTP 429): {err_body[:200]}") from exc
            if exc.code in (429, 500, 503) and attempt < 6:
                time.sleep(delay)
                delay = min(delay * 2.0, 30.0)
                continue
            raise RuntimeError(f"HTTP {exc.code}: {err_body[:240]}") from exc
        except Exception as exc:
            if attempt < 6:
                time.sleep(delay)
                delay = min(delay * 1.8, 20.0)
                continue
            raise RuntimeError(str(exc)) from exc
    raise RuntimeError("Exhausted retries")


def pcm_to_mp3(pcm_bytes: bytes, out_file: Path, ffmpeg_bin: str) -> None:
    af = (
        "highpass=f=85,"
        "loudnorm=I=-16:TP=-1.5:LRA=11,"
        "afade=t=in:st=0:d=0.015,"
        "areverse,afade=t=in:st=0:d=0.02,areverse"
    )
    subprocess.run(
        [
            ffmpeg_bin,
            "-v",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            "-i",
            "-",
            "-af",
            af,
            "-c:a",
            "libmp3lame",
            "-b:a",
            "48k",
            str(out_file),
        ],
        input=pcm_bytes,
        check=True,
    )


def write_manifests(out_dir: Path, hashes: list[str]) -> tuple[Path, Path]:
    sorted_ids = sorted(set(hashes))
    payload = json.dumps(sorted_ids, indent=2) + "\n"
    out_manifest = out_dir / "gemini.json"
    out_manifest.write_text(payload, encoding="utf-8")
    src_manifest = Path(__file__).resolve().parents[2] / "src" / "audio" / "gemini-manifest.json"
    src_manifest.write_text(payload, encoding="utf-8")
    return out_manifest, src_manifest


def main() -> int:
    parser = argparse.ArgumentParser(description="Synthesize Kannur Malayalam MP3s with Gemini TTS.")
    parser.add_argument("input", type=Path, help="Input JSON array of lines")
    parser.add_argument("--out", type=Path, default=Path("public/assets/voice"), help="Output voice directory")
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"Gemini TTS model (default: {DEFAULT_MODEL})")
    parser.add_argument("--limit", type=int, default=0, help="Only process first N lines (0 = all)")
    parser.add_argument("--workers", type=int, default=4, help="Parallel TTS workers (default: 4)")
    parser.add_argument("--dry-run", action="store_true", help="Validate and summarize without calling API")
    args = parser.parse_args()

    entries = load_entries(args.input)
    todo = entries[: args.limit] if args.limit > 0 else entries
    out_dir = args.out
    if not out_dir.is_absolute():
        out_dir = (Path.cwd() / out_dir).resolve()

    existing = [e for e in todo if (out_dir / f"{e['hash']}.mp3").exists() and (out_dir / f"{e['hash']}.mp3").stat().st_size > 1000]
    to_generate = [e for e in todo if not ((out_dir / f"{e['hash']}.mp3").exists() and (out_dir / f"{e['hash']}.mp3").stat().st_size > 1000)]

    if args.dry_run:
        voices_used = sorted({e["voice"] for e in todo})
        est_kb = round(len(to_generate) * ESTIMATED_BYTES_PER_LINE / 1024, 1)
        print(f"[dry-run] Validated {len(entries)} unique lines (selected {len(todo)}, {len(existing)} existing, {len(to_generate)} to generate)")
        print(f"[dry-run] Model: {args.model} | Voices ({len(voices_used)}): {', '.join(voices_used)}")
        print(f"[dry-run] Output dir: {out_dir}")
        print(f"[dry-run] Estimated new size: ~{est_kb} KB")
        return 0

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        print("Error: GEMINI_API_KEY environment variable is not set.", file=sys.stderr)
        return 1

    ffmpeg_bin = find_ffmpeg()
    out_dir.mkdir(parents=True, exist_ok=True)
    lock = threading.Lock()
    done_hashes: list[str] = [e["hash"] for e in existing]
    failed: list[str] = []
    started = time.time()
    completed = 0

    def run_one(entry: dict) -> None:
        nonlocal completed
        out_file = out_dir / f"{entry['hash']}.mp3"
        pcm = synthesize_pcm(api_key, args.model, entry["voice"], entry["ml"], entry["style"])
        pcm_to_mp3(pcm, out_file, ffmpeg_bin)
        with lock:
            done_hashes.append(entry["hash"])
            completed += 1
            if completed % 25 == 0 or completed == len(to_generate):
                elapsed = round(time.time() - started, 1)
                print(f"[{completed}/{len(to_generate)}] {elapsed}s elapsed ({entry['voice']})", flush=True)

    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = {pool.submit(run_one, e): e for e in to_generate}
        for fut in concurrent.futures.as_completed(futures):
            e = futures[fut]
            try:
                fut.result()
            except Exception as exc:
                with lock:
                    failed.append(f"{e['hash']} ({e['voice']}): {exc}")
                print(f"FAILED {e['hash']}: {exc}", file=sys.stderr, flush=True)

    out_manifest, src_manifest = write_manifests(out_dir, done_hashes)
    print(f"Manifest written: {out_manifest} and {src_manifest} ({len(set(done_hashes))} active IDs)")
    if failed:
        print(f"{len(failed)} lines failed.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
