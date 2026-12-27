# Local OmniVoice generation

This folder contains the darjalingo speech-generation scripts and an English Jupyter notebook for testing `k2-fsa/OmniVoice` on a local computer.

## Requirements

- Python 3.11 or 3.12
- [`uv`](https://docs.astral.sh/uv/)
- About 3 GiB of free RAM for CPU generation
- Internet access for the first model download; subsequent runs use the local Hugging Face cache

No GPU is required. The root `pyproject.toml` and `uv.lock` manage all Python dependencies, including CPU PyTorch wheels and the Jupyter development group.

## Quick start

Run these commands from the repository root:

```bash
uv sync --group dev
uv run python tts_generation/generer-grammaire-omnivoice.py --help
uv run python tts_generation/generer-conjugaison-omnivoice.py --help
```

`uv sync` creates the project environment in `.venv`. Use `uv lock --check` to verify that the lockfile matches `pyproject.toml`.

## Jupyter notebook

Start Jupyter from the repository root:

```bash
uv run --group dev jupyter notebook tts_generation/omnivoice_getting_started.ipynb
```

The notebook explains how to locate the repository, configure CPU generation, load OmniVoice, generate three Arabic examples with alternating `male`/`female` instructions, save WAV files and play them in the notebook. Generated files default to `tts_generation/output/`; set the `OMNIVOICE_OUTPUT_DIR` environment variable to use another directory.

## Generate project audio

Generate the 14 Grammar examples:

```bash
uv run python tts_generation/generer-grammaire-omnivoice.py \
  --language arq --steps 32 --seed 42 --device cpu --dtype float32 --threads 5
```

Generate the 189 unique Conjugation forms (149 existing forms and 40 additions for « dire » and « venir »):

```bash
uv run python tts_generation/generer-conjugaison-omnivoice.py \
  --language arq --steps 32 --seed 42 --device cpu --dtype float32 --threads 5 --batch-size 8
```

Existing WAV files are reused when their SHA-256 matches `darjalingo_src/data/audio.json`. Use `--only <id...>` to select items and `--force` to regenerate them. Do not run both scripts concurrently.

The scripts update the project audio manifests and write reports to `controles/`. OmniVoice entries are read and written under `grammarOmnivoice` and `conjugationOmnivoice` in `darjalingo_src/data/audio.json`; the separate `develop` MP3 groups `grammar` and `conjugation` are left unchanged. New generations and regenerations alternate `male` and `female` globally across Grammar and Conjugation, with a maximum difference of one. Existing audio remains unchanged unless explicitly regenerated.

## Files

- `generer-grammaire-omnivoice.py`: sequential Grammar generation.
- `generer-conjugaison-omnivoice.py`: batched Conjugation generation with individual retries.
- `omnivoice_getting_started.ipynb`: interactive English tutorial and playback test.
- `output/`: default notebook output directory, created on demand.

On Windows, `maxRssGiB` is `null` in generation reports because the Unix `resource` module is unavailable. This does not affect model loading or audio generation.

OmniVoice weights are licensed under **CC-BY-NC 4.0**. Retain attribution and check the non-commercial terms before use.
