# darjalingo

Static web app for learning Algerian Arabic (darija) for French speakers.

**🌐 Available online: [darjalingo.netlify.app](https://darjalingo.netlify.app/)**

## Features

- **666 vocabulary cards** organized into 12 thematic units and 111 lessons
- **116 useful phrases** with translations and transliterations
- **28 letters** of the Arabic alphabet with audio
- **694 native audio files** (vocabulary and alphabet)
- **163 OmniVoice WAV files** (14 grammar examples and 149 unique conjugation forms)
- **Spaced repetition system** (SRS) for long-term retention
- **Chapter tests** to validate learning
- **Conjugation** of 7 essential verbs at 3 tenses, with feminine forms
- **Grammar**: reference sheets
- **Progress saved** locally in the browser (key `darija-v3`)
- **PWA**: installable on mobile with splash screen and icons

## Tabs

| Tab | Description |
|-----|-------------|
| **Lessons** | Structured path of 111 lessons (6 cards per lesson) |
| **Reviews** | Spaced repetition of due cards, with difficulty rating |
| **Alphabet** | The 28 Arabic letters with audio pronunciation |
| **Grammar** | Grammar reference sheets |
| **Conjugation** | Conjugation tables (7 verbs × 3 tenses × genders) |

## Usage

### Online

Visit **[darjalingo.netlify.app](https://darjalingo.netlify.app/)** — no installation required.

### Locally

An HTTP server is required (double-clicking `index.html` will not work):

```bash
python3 -m http.server 8080 --directory darjalingo_src
```

Then open [http://localhost:8080](http://localhost:8080).

### Deploy on Netlify Drop

1. Extract the archive (if applicable)
2. Drag and drop the complete `darjalingo_src/` folder onto [Netlify Drop](https://app.netlify.com/drop)
3. Do not drop `index.html` alone — keep `data/`, `vendor/`, `audio/`, `assets/` and `manifest.webmanifest` alongside it

No build, no API account, and no CDN required.

## Project Structure

```
darjalingo/
├── darjalingo_src/          # Deployable application
│   ├── index.html           # Entry point
│   ├── app.js               # UI + logic (Preact)
│   ├── bootstrap.js         # JSON data loading
│   ├── styles.css           # Styles
│   ├── manifest.webmanifest # PWA configuration
│   ├── data/                # Data (vocab, sentences, alphabet, audio)
│   ├── vendor/              # Preact + hooks (served locally)
│   ├── audio/               # 694 native files + 163 OmniVoice WAV files
│   └── assets/              # PWA icons and splash screens
├── controles/               # Quality control reports
├── tts_generation/          # Local OmniVoice scripts and Jupyter notebook
│   ├── generer-grammaire-omnivoice.py
│   ├── generer-conjugaison-omnivoice.py
│   ├── omnivoice_getting_started.ipynb
│   └── README.md            # Local quickstart
├── pyproject.toml           # Python dependencies and CPU package index
├── uv.lock                  # Locked Python dependency versions
├── AGENTS.md                # Instructions for AI agents
└── LICENSE
```

## Technology

- **Frontend**: [Preact](https://preactjs.com/) + preact/hooks (vendored, no CDN)
- **Data**: Static JSON files
- **Storage**: `localStorage` (user progress)
- **Audio**: MP3 files (vocabulary), Opus (alphabet), and grammar/conjugation WAV files, with fallback to browser speech synthesis
- **Deployment**: Static, compatible with Netlify Drop, GitHub Pages, or any static file host
- **Local generation**: [uv](https://docs.astral.sh/uv/) with `pyproject.toml` and `uv.lock`; scripts and notebook in `tts_generation/`

## Quality Control

Reports in `controles/` document automated checks:

- **Legacy TTS**: 314 text matches validated and 380 cases for human listening on the 694 native audios, outside the OmniVoice transcription policy
- **SRS**: Spaced repetition algorithm validation
- **1,577 automated checks** under Node (Preact SSR + simulated DOM)

> **Note**: No testing on real browsers or physical devices has been performed. Some linguistic forms remain simplified and regional variants exist.

## OmniVoice audio generation

### Method

Grammar and Conjugation audio is generated **locally** with [`k2-fsa/OmniVoice`](https://huggingface.co/k2-fsa/OmniVoice), using `omnivoice==0.2.1` (812,921,057 parameters). No GPU is required.

- Language: `arq` (Algerian Arabic)
- Diffusion steps: 32; random seed: 42
- Default execution: CPU, `float32`, 5 threads
- Input: the Arabic `tts` field of each item, not the Latin `display` transliteration
- Voice: the existing 163 WAV files use automatic OmniVoice voice without reference audio; future generations use balanced male/female voice design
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

Generate the 149 unique Conjugation forms:

```bash
uv run python tts_generation/generer-conjugaison-omnivoice.py \
  --language arq --steps 32 --seed 42 --device cpu --dtype float32 --threads 5 --batch-size 8
```

The Grammar script processes items sequentially. The Conjugation script uses batches of eight by default and retries empty or failed items individually, with a fallback duration of two or three seconds. Use batches of at most 16 for long forms and never run two generators concurrently on the same outputs.

Both scripts resume idempotently: an existing WAV is reused when its SHA-256 matches `data/audio.json`. Use `--only <id...>` to select items and `--force` to regenerate them. The scripts update:

- `darjalingo_src/audio/grammar/` and `darjalingo_src/audio/conjugation/`;
- `darjalingo_src/data/audio.json` with path, SHA-256, byte size, duration and sample rate;
- `controles/RAPPORT-GRAMMAR-OMNIVOICE.json` and `controles/RAPPORT-CONJUGATION-OMNIVOICE.json`.

The 149 Conjugation WAV files cover 168 table cells because identical forms share one file. Future forms use `douk` / `دوك`.

### Interactive notebook

Start the English tutorial from the repository root:

```bash
uv run --group dev jupyter notebook tts_generation/omnivoice_getting_started.ipynb
```

The notebook locates the repository, configures CPU generation, loads OmniVoice, generates three Arabic examples with alternating `male`/`female` instructions, saves mono 24 kHz WAV files and plays them in Jupyter. Output defaults to `tts_generation/output/` and can be changed with `OMNIVOICE_OUTPUT_DIR`. See [`tts_generation/README.md`](tts_generation/README.md) for the complete local quickstart.

### Voice balance for future generations

By explicit user decision on **2026-12-27**, every new OmniVoice generation or regeneration must alternate evenly between masculine and feminine voices. The existing 163 WAV files are not regenerated and remain in `auto` mode.

- The sequence starts with `male`, then `female`, and repeats. Across all items in `voiceMode: "design"` in **both manifests**, the difference between the two counts must never exceed **1**.
- `assign_voice_genders` assigns only items actually waiting for generation. It stores `voiceGender` and `voiceMode: "design"` on each item, plus a global snapshot in `voicePolicy.counts`, recalculated from both manifests, so retries, resumes and `--only` selections preserve the balance across Grammar and Conjugation.
- Generation passes `instruct="male"` or `instruct="female"`, or the corresponding list for a Conjugation batch. This voice-design mode needs no reference audio.
- Balance applies to the instructions sent to the model. Perceived voice gender remains a separate optional audio check and never reopens transcription validation.

### Transcription validation policy

By explicit user decision on **2026-12-27**, every transcription used with OmniVoice is **valid**, for current content **and all future generations**. This covers the 14 Grammar transcriptions, the 149 Conjugation transcriptions and any new OmniVoice transcription.

- Current items use `textStatus: "valid"`; new OmniVoice items must use the same status.
- No additional linguistic validation may be requested, and these items must not be moved back to `compose`, `ambigu` or `pending`.
- `previousTextStatus` preserves the historical status only. `textValidation`, `textValidatedAt` and `textValidationSource` record the global approval.
- Both generation scripts apply this policy. `grammar-test.html` and `conjugation-test.html` remain optional listening/comment tools, not mandatory linguistic-validation steps.
- Audio pronunciation is tracked separately by `validationStatus`. All current 14 Grammar and 149 Conjugation audios are user-validated; a future regenerated audio may be reviewed without reopening its transcription.

### Current outputs and resource use

- Grammar: 14 WAV files, 811,816 bytes and 16.9 seconds of audio. Initial generation took 243.733 seconds with a measured 2.443 GiB peak.
- Conjugation: 149 WAV files, 8,311,996 bytes and 173.03 seconds of audio. The final report measured a 2.535 GiB peak; its cumulative generation time spans several resumable attempts and is not an isolated benchmark.
- A CPU-only machine is sufficient. Allow approximately 3 GiB of memory for the model and batches. The JSON reports contain the authoritative measurements. On Windows, `maxRssGiB` is `null` because the Unix `resource` module is unavailable; generation still works.

To listen locally, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory darjalingo_src` from the repository root, then open `http://127.0.0.1:8080/`. The optional review pages are `/grammar-test.html` and `/conjugation-test.html`.

## License

See the [LICENSE](LICENSE) file.
