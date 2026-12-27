#!/usr/bin/env python3

import argparse
import hashlib
import importlib.metadata
import json
import random
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

try:
    import resource
except ImportError:
    resource = None

import numpy as np
import soundfile as sf
import torch
from omnivoice import OmniVoice

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "darjalingo_src"
MANIFEST_PATH = SOURCE / "data" / "grammar-test.json"
AUDIO_MANIFEST_PATH = SOURCE / "data" / "audio.json"
REPORT_PATH = ROOT / "controles" / "RAPPORT-GRAMMAR-OMNIVOICE.json"
OTHER_MANIFEST_PATH = SOURCE / "data" / "conjugation-test.json"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, value, compact=False):
    if compact:
        content = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    else:
        content = json.dumps(value, ensure_ascii=False, indent=2) + "\n"
    path.write_text(content, encoding="utf-8")


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()



def max_rss_gib():
    if resource is None:
        return None
    rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    if sys.platform == "darwin":
        rss /= 1024
    return round(rss / 1024 / 1024, 3)


def apply_text_validation_policy(manifest):
    text_validation = manifest.setdefault("textValidation", {
        "status": "valid",
        "updatedAt": "2026-12-27T12:41:08.610Z",
        "source": "Demande explicite de l’utilisateur le 2026-12-27 : les transcriptions OmniVoice actuelles et futures sont validées.",
        "scope": "Toutes les transcriptions utilisées avec OmniVoice, actuelles et futures.",
        "validationRequired": False
    })
    for item in manifest["items"]:
        previous = item.get("textStatus")
        if previous and previous != "valid":
            item.setdefault("previousTextStatus", previous)
        item["textStatus"] = "valid"
        item.setdefault("textValidatedAt", text_validation["updatedAt"])
        item.setdefault("textValidationSource", text_validation["source"])


def assign_voice_genders(manifest, pending_items, other_items=()):
    policy = manifest.setdefault("voicePolicy", {
        "status": "active",
        "updatedAt": "2026-12-27T12:49:00.647Z",
        "source": "Demande explicite de l’utilisateur le 2026-12-27 : alternance équilibrée des voix masculine et féminine pour les futures générations OmniVoice.",
        "appliesTo": "Uniquement aux items nouvellement générés ou régénérés ; les 163 WAV existants restent en mode auto.",
        "mode": "alternate",
        "balanceScope": "global",
        "sequence": ["male", "female"],
        "balanceTolerance": 1,
        "referenceRequired": False,
        "counts": {"male": 0, "female": 0}
    })
    counts = {"male": 0, "female": 0}
    for item in list(manifest["items"]) + list(other_items):
        gender = item.get("voiceGender")
        if item.get("voiceMode") == "design" and gender in counts:
            counts[gender] += 1
    for item in pending_items:
        gender = item.get("voiceGender")
        if item.get("voiceMode") == "design" and gender in counts:
            continue
        gender = "male" if counts["male"] <= counts["female"] else "female"
        item["voiceGender"] = gender
        item["voiceMode"] = "design"
        counts[gender] += 1
    if abs(counts["male"] - counts["female"]) > policy["balanceTolerance"]:
        raise ValueError(f"Déséquilibre des voix: {counts}")
    policy["counts"] = counts
    return counts


def parse_args():
    parser = argparse.ArgumentParser(description="Génère les exemples de grammaire avec OmniVoice.")
    parser.add_argument("--model", default="k2-fsa/OmniVoice")
    parser.add_argument("--language", default="arq")
    parser.add_argument("--steps", type=int, default=32)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--device", default="cpu")
    parser.add_argument("--dtype", choices=["float32", "float16"], default="float32")
    parser.add_argument("--threads", type=int, default=5)
    parser.add_argument("--only", nargs="*")
    parser.add_argument("--force", action="store_true")
    return parser.parse_args()


def main():
    args = parse_args()
    if args.steps < 1 or args.threads < 1:
        raise ValueError("steps et threads doivent être positifs")
    manifest = read_json(MANIFEST_PATH)
    audio_manifest = read_json(AUDIO_MANIFEST_PATH)
    grammar_audio = audio_manifest.setdefault("grammar", {})
    apply_text_validation_policy(manifest)
    items = manifest["items"]
    other_items = read_json(OTHER_MANIFEST_PATH).get("items", []) if OTHER_MANIFEST_PATH.is_file() else []
    selected = None
    if args.only is not None:
        selected = set(args.only)
        unknown = selected - {item["id"] for item in items}
        if unknown:
            raise ValueError("Identifiants inconnus: " + ", ".join(sorted(unknown)))
    output_dir = SOURCE / "audio" / "grammar"
    output_dir.mkdir(parents=True, exist_ok=True)
    pending = []
    results = []
    previous_results = {}
    if REPORT_PATH.is_file():
        previous_results = {r["id"]: r for r in read_json(REPORT_PATH).get("items", [])}
    for item in items:
        should_generate = selected is None or item["id"] in selected
        relative = Path("audio") / "grammar" / f"{item['id']}.wav"
        path = SOURCE / relative
        previous_audio = grammar_audio.get(item["id"], {})
        if (not args.force or not should_generate) and path.is_file() and previous_audio.get("sha256") == sha256(path):
            info = sf.info(path)
            previous_result = previous_results.get(item["id"], {})
            results.append({
                "id": item["id"],
                "status": "skipped",
                "textStatus": item["textStatus"],
                "voiceGender": item.get("voiceGender", "auto"),
                "voiceMode": item.get("voiceMode", "auto"),
                "file": relative.as_posix(),
                "sha256": previous_audio["sha256"],
                "bytes": path.stat().st_size,
                "durationSeconds": round(info.frames / info.samplerate, 3),
                "generationSeconds": previous_result.get("generationSeconds", 0),
            })
            continue
        if not should_generate:
            results.append({
                "id": item["id"],
                "status": "error",
                "textStatus": item["textStatus"],
                "voiceGender": item.get("voiceGender", "auto"),
                "voiceMode": item.get("voiceMode", "auto"),
                "file": relative.as_posix(),
                "error": "Fichier absent ou invalide et exemple non sélectionné",
            })
            continue
        pending.append((item, relative, path))
    assign_voice_genders(manifest, [item for item, _, _ in pending], other_items)
    reused = sum(result["status"] == "skipped" for result in results)
    print(f"{reused} fichier(s) déjà valide(s), {len(pending)} à générer", flush=True)
    if pending:
        torch.set_num_threads(args.threads)
        dtype = torch.float16 if args.dtype == "float16" else torch.float32
        model = OmniVoice.from_pretrained(args.model, device_map=args.device, dtype=dtype)
        for item, relative, path in pending:
            random.seed(args.seed)
            np.random.seed(args.seed)
            torch.manual_seed(args.seed)
            started = time.monotonic()
            try:
                audio = model.generate(
                    text=item["tts"],
                    language=args.language,
                    num_step=args.steps,
                    duration=item.get("duration"),
                    instruct=item["voiceGender"],
                )[0]
                elapsed = time.monotonic() - started
                if not len(audio) or not np.isfinite(audio).all() or float(np.max(np.abs(audio))) < 0.001:
                    raise ValueError("Audio vide, non fini ou silencieux")
                temporary = path.with_suffix(".tmp.wav")
                sf.write(temporary, audio, manifest["generation"]["sampleRate"], subtype="PCM_16")
                temporary.replace(path)
                info = sf.info(path)
                digest = sha256(path)
                grammar_audio[item["id"]] = {
                    "file": relative.as_posix(),
                    "sha256": digest,
                    "bytes": path.stat().st_size,
                    "durationSeconds": round(info.frames / info.samplerate, 3),
                    "sampleRate": info.samplerate,
                }
                results.append({
                    "id": item["id"],
                    "status": "generated",
                    "textStatus": item["textStatus"],
                    "voiceGender": item.get("voiceGender", "auto"),
                    "voiceMode": item.get("voiceMode", "auto"),
                    "file": relative.as_posix(),
                    "sha256": digest,
                    "bytes": path.stat().st_size,
                    "durationSeconds": round(info.frames / info.samplerate, 3),
                    "generationSeconds": round(elapsed, 3),
                })
                print(f"Généré {item['id']}: {info.frames / info.samplerate:.2f}s en {elapsed:.2f}s", flush=True)
            except Exception as error:
                results.append({
                    "id": item["id"],
                    "status": "error",
                    "textStatus": item["textStatus"],
                    "voiceGender": item.get("voiceGender", "auto"),
                    "voiceMode": item.get("voiceMode", "auto"),
                    "file": relative.as_posix(),
                    "error": f"{type(error).__name__}: {error}",
                })
                print(f"Échec {item['id']}: {type(error).__name__}: {error}", flush=True)
            manifest["generation"].update({
                "model": args.model,
                "libraryVersion": importlib.metadata.version("omnivoice"),
                "language": args.language,
                "steps": args.steps,
                "seed": args.seed,
                "device": args.device,
                "dtype": args.dtype,
                "generatedAt": datetime.now(timezone.utc).isoformat(),
            })
            write_json(MANIFEST_PATH, manifest)
            write_json(AUDIO_MANIFEST_PATH, audio_manifest, compact=True)
            order = {item["id"]: index for index, item in enumerate(manifest["items"])}
            results.sort(key=lambda result: order[result["id"]])
            write_json(REPORT_PATH, {
                "summary": {
                    "total": len(results),
                    "available": sum(r["status"] != "error" for r in results),
                    "generatedThisRun": sum(r["status"] == "generated" for r in results),
                    "reusedThisRun": sum(r["status"] == "skipped" for r in results),
                    "errors": sum(r["status"] == "error" for r in results),
                    "audioSeconds": round(sum(r.get("durationSeconds", 0) for r in results), 3),
                    "generationSeconds": round(sum(r.get("generationSeconds", 0) for r in results), 3),
                    "maxRssGiB": max_rss_gib(),
                },
                "textValidation": manifest["textValidation"],
                "voicePolicy": manifest["voicePolicy"],
                "limits": [
                    "Les statuts de prononciation sont suivis dans le manifeste ; un nouvel audio peut être réécouté séparément.",
                    "Voix automatique pour les WAV existants ; alternance male/female équilibrée pour les nouvelles générations, sans audio de référence.",
                    "Transcriptions OmniVoice validées pour les contenus actuels et futurs ; aucune validation linguistique requise.",
                ],
                "items": results,
            })
    failures = [r for r in results if r["status"] == "error"]
    if failures:
        raise SystemExit(1)
    print(f"Terminé: {len(results)} élément(s), aucun échec", flush=True)


if __name__ == "__main__":
    main()
