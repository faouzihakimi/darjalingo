# darjalingo

Static web app for learning Algerian Arabic (darija) for French speakers.

**🌐 Available online: [darjalingo.netlify.app](https://darjalingo.netlify.app/)**

## Features

- **732 vocabulary cards** organized into 16 thematic units and 120 lessons
- **253 useful phrases** with translations and transliterations
- **28 letters** of the Arabic alphabet with audio
- **585 audio files**: 382 `develop` files (vocabulary, alphabet, grammar and conjugation MP3/Opus) plus 203 OmniVoice WAV files (14 grammar examples and 189 unique conjugation forms)
- **Spaced repetition system** (SRS) for long-term retention
- **Lesson and chapter validation** with at most two errors; chapter tests require 8 correct answers out of 10, with a confirmation dialog before starting
- **Conjugation** of 9 essential verbs at 3 tenses, with feminine forms
- **Built-in exercises** (Grammar and Conjugation tabs) with multiple-choice questions, immediate feedback, final score and restart
- **Progress saved** locally in the browser (key `darija-v3`)
- **Optional daily reminder**: browser notification at 08:00, or on the first opening afterward, while the app is open and a streak is at risk
- **Streak sharing** with a "Partager" button after completing the daily lesson
- **PWA**: installable on mobile with splash screen and icons

## Tabs

| Tab | Description |
|-----|-------------|
| **Lessons** | Structured path of 120 lessons across 16 units; progression requires at most two errors. Chapter skip button with confirmation dialog |
| **Reviews** | Spaced repetition of due cards, with difficulty rating |
| **Alphabet** | The 28 Arabic letters with audio pronunciation |
| **Grammar** | 14 OmniVoice examples with Arabic transcriptions and WAV playback; exercises available via the button at the bottom |
| **Conjugation** | OmniVoice tables for 9 verbs × 3 tenses, Arabic transcriptions and 189 WAV files covering 216 cells; exercises available via the button at the bottom |

The 16 units: Salutations & politesse, Opinions & connecteurs, Verbes & actions, Nombres & temps, Nourriture & boisson, Famille & proches, Questions & communication, Maison & vie quotidienne, Corps & santé, Voyage ville & nature, Couleurs & qualités, Travail études & société, Shopping & argent, Vêtements & mode, Loisirs & divertissement, Technologie & médias.

## Usage

### Online

Visit **[darjalingo.netlify.app](https://darjalingo.netlify.app/)** — no installation required.

### Locally

An HTTP server is required (double-clicking `index.html` will not work):

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory darjalingo_src
```

Then open [http://127.0.0.1:8080](http://127.0.0.1:8080).

### Deploy on Netlify Drop

1. Extract the archive (if applicable)
2. Drag and drop the complete `darjalingo_src/` folder onto [Netlify Drop](https://app.netlify.com/drop)
3. Do not drop `index.html` alone — keep `data/`, `vendor/`, `audio/`, `assets/` and `manifest.webmanifest` alongside it

No build, no API account, and no CDN are required for the deployed app.

## Development workflow

- Fetch `origin`, then create every new `vibe/` branch from `origin/develop`, not from `main`.
- Target every pull request from these branches to `develop`, never to `main`.
- Keep both audio families during merges: `develop` MP3 files in `grammar`/`conjugation`, OmniVoice WAV files in `grammarOmnivoice`/`conjugationOmnivoice`, and the `develop` exercises under their dedicated button.

## Project Structure

```
darjalingo/
├── darjalingo_src/          # Deployable application
│   ├── index.html           # Entry point
│   ├── app.js               # UI + logic (Preact)
│   ├── bootstrap.js         # JSON data loading and validation
│   ├── styles.css           # Styles
│   ├── manifest.webmanifest # PWA configuration
│   ├── data/                # Vocab, sentences, alphabet, units and audio manifest
│   ├── vendor/              # Preact + hooks (served locally)
│   ├── audio/               # 382 develop files + 203 OmniVoice WAV files
│   └── assets/              # PWA icons and splash screens
├── controles/               # Quality controls (not deployed)
│   ├── controle-app.mjs
│   └── RAPPORT-APP.json
├── tts_generation/          # Local OmniVoice scripts and Jupyter notebook
│   ├── generer-grammaire-omnivoice.py
│   ├── generer-conjugaison-omnivoice.py
│   ├── omnivoice_getting_started.ipynb
│   └── README.md            # Local quickstart
├── pyproject.toml           # Python dependencies and CPU package index
├── uv.lock                  # Locked Python dependency versions
├── refs/                    # Anki, PDF and website references (not deployed)
├── AGENTS.md                # Instructions for AI agents
├── README.md
└── LICENSE
```

## Technology

- **Frontend**: [Preact](https://preactjs.com/) + preact/hooks (vendored, no CDN)
- **Data**: Static JSON files
- **Storage**: `localStorage` (user progress)
- **Audio**: MP3/Opus `develop` files and OmniVoice WAV files, with fallback to browser speech synthesis. The main Grammar and Conjugation tabs use OmniVoice; `develop` MP3 files power the built-in exercises
- **Deployment**: Static, compatible with Netlify Drop, GitHub Pages, or any static file host
- **Local generation**: [uv](https://docs.astral.sh/uv/) with `pyproject.toml` and `uv.lock`; scripts and notebook in `tts_generation/`

## Quality Control

Run the automated checks with:

```bash
node controles/controle-app.mjs
```

The checks cover syntax, JSON data, integrity of both audio families, OmniVoice tab rendering, the `develop` exercises, SRS, notifications and streak sharing. The report is written to `controles/RAPPORT-APP.json`.

> **Note**: Checks run under Node with Preact SSR and a simulated DOM. No testing on real browsers or physical devices has been performed. Some linguistic forms remain simplified and regional variants exist.

## OmniVoice audio generation

### Method

Grammar and Conjugation audio is generated **locally** with [`k2-fsa/OmniVoice`](https://huggingface.co/k2-fsa/OmniVoice), using `omnivoice==0.2.1` (812,921,057 parameters). No GPU is required.

- Language: `arq` (Algerian Arabic)
- Diffusion steps: 32; random seed: 42
- Default execution: CPU, `float32`, 5 threads
- Input: the Arabic `tts` field of each item, not the Latin `display` transliteration
- Voice: 149 non-regenerated WAV files use automatic OmniVoice voice without reference audio; the 54 regenerated or new WAV files (14 Manger and 40 « dire »/« venir ») use balanced male/female voice design
- Output: PCM 16-bit mono WAV at 24 kHz

Python dependencies are managed exclusively with **uv** through the root `pyproject.toml` and `uv.lock`, including CPU PyTorch wheels and the Jupyter development group. They are only needed for generation. The deployed application remains fully static and needs neither Python nor a CDN. The first generation downloads the model weights from Hugging Face into the local cache.

OmniVoice weights are licensed under **CC-BY-NC 4.0**. Retain attribution and check the non-commercial terms before use.

### Generate or regenerate

Install the generation dependencies:

```bash
uv sync --group dev
```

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

The Grammar script processes items sequentially. The Conjugation script uses batches of eight by default and retries empty or failed items individually, with a fallback duration of two or three seconds. Use batches of at most 16 for long forms and never run two generators concurrently on the same outputs.

Both scripts resume idempotently: an existing WAV is reused when its SHA-256 matches `data/audio.json`. Use `--only <id...>` to select items and `--force` to regenerate them. They read and write only `grammarOmnivoice` and `conjugationOmnivoice`; the `develop` MP3 groups `grammar` and `conjugation` are left unchanged. The scripts update:

- `darjalingo_src/audio/grammar/` and `darjalingo_src/audio/conjugation/`;
- `darjalingo_src/data/audio.json` with path, SHA-256, byte size, duration and sample rate;
- report files in `controles/`.

The 189 Conjugation WAV files cover 216 table cells because identical forms share one file. Future forms use `douk` / `دوك`.

On **2026-12-27**, Manger was corrected to the infinitive `nakoul` / `ناكل` and to present/future forms using kaf (`nakoul`, `takoul`, `yakoul`, etc.). Fourteen WAV files were regenerated and the affected lessons were aligned. Existing IDs and filenames are retained for resumability. The past `klit` / `kal`, `develop` MP3 files and `develop` exercises are unchanged.

### Interactive notebook

Start the English tutorial from the repository root:

```bash
uv run --group dev jupyter notebook tts_generation/omnivoice_getting_started.ipynb
```

The notebook locates the repository, configures CPU generation, loads OmniVoice, generates three Arabic examples with alternating `male`/`female` instructions, saves mono 24 kHz WAV files and plays them in Jupyter. Output defaults to `tts_generation/output/` and can be changed with `OMNIVOICE_OUTPUT_DIR`. See [`tts_generation/README.md`](tts_generation/README.md) for the complete local quickstart.

### Voice balance for future generations

By explicit user decision on **2026-12-27**, every new OmniVoice generation or regeneration must alternate evenly between masculine and feminine voices. The 149 non-regenerated WAV files remain in `auto` mode. The 54 regenerated or new WAV files use `voiceMode: "design"`: 14 for Manger (7 `male`, 7 `female`) and 40 for « dire »/« venir » (20 `male`, 20 `female`), totaling 27 `male` and 27 `female` voices.

- The sequence starts with `male`, then `female`, and repeats. Across all items in `voiceMode: "design"` in **both manifests**, the difference between the two counts must never exceed **1**.
- `assign_voice_genders` assigns only items actually waiting for generation. It stores `voiceGender` and `voiceMode: "design"` on each item, plus a global snapshot in `voicePolicy.counts`, recalculated from both manifests, so retries, resumes and `--only` selections preserve the balance across Grammar and Conjugation.
- Generation passes `instruct="male"` or `instruct="female"`, or the corresponding list for a Conjugation batch. This voice-design mode needs no reference audio.
- Balance applies to the instructions sent to the model. Perceived voice gender remains a separate optional audio check and never reopens transcription validation.

### Transcription validation policy

By explicit user decision on **2026-12-27**, every transcription used with OmniVoice is **valid**, for current content **and all future generations**. This covers the 14 Grammar transcriptions, the 189 Conjugation transcriptions and any new OmniVoice transcription.

- Current items use `textStatus: "valid"`; new OmniVoice items must use the same status.
- No additional linguistic validation may be requested, and these items must not be moved back to `compose`, `ambigu` or `pending`.
- `previousTextStatus` preserves the historical status only. `textValidation`, `textValidatedAt` and `textValidationSource` record the global approval.
- Both generation scripts apply this policy.

### Current outputs and resource use

- Grammar: 14 WAV files, 811,816 bytes and 16.9 seconds of audio. Initial generation took 243.733 seconds with a measured 2.443 GiB peak.
- Conjugation: 189 WAV files, 10,408,956 bytes and 216.68 seconds of audio. The 14 Manger WAV files total 797,416 bytes and 16.6 seconds; the 40 new « dire »/« venir » files total 2,090,720 bytes and 43.52 seconds, with 260.504 seconds of generation. The merged report totals 1,981.095 seconds of generation and measured a 2.701 GiB peak; its cumulative generation time includes earlier attempts and is not an isolated benchmark.
- A CPU-only machine is sufficient. Allow approximately 3 GiB of memory for the model and batches. On Windows, `maxRssGiB` is `null` because the Unix `resource` module is unavailable; generation still works.

To listen locally, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory darjalingo_src` from the repository root, then open `http://127.0.0.1:8080/`.

## License

This project is licensed under the [Apache License 2.0](LICENSE).
