# darjalingo

Static web app for learning Algerian Arabic (darija) for French speakers.

**🌐 Available online: [darjalingo.netlify.app](https://darjalingo.netlify.app/)**

## Features

- **666 vocabulary cards** organized into 12 thematic units and 111 lessons
- **116 useful phrases** with translations and transliterations
- **28 letters** of the Arabic alphabet with audio
- **694 native audio files** (vocabulary and alphabet)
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
│   ├── audio/               # 694 audio files (mp3 + opus)
│   └── assets/              # PWA icons and splash screens
├── controles/               # Quality control reports
├── AGENTS.md                # Instructions for AI agents
└── LICENSE
```

## Technology

- **Frontend**: [Preact](https://preactjs.com/) + preact/hooks (vendored, no CDN)
- **Data**: Static JSON files
- **Storage**: `localStorage` (user progress)
- **Audio**: MP3 files (vocabulary), Opus (alphabet), and grammar/conjugation-test WAV files, with fallback to browser speech synthesis
- **Deployment**: Static, compatible with Netlify Drop, GitHub Pages, or any static file host

## Quality Control

Reports in `controles/` document automated checks:

- **TTS**: 314 text matches validated, 380 cases requiring human listening (automatic transcription is unreliable for darija)
- **SRS**: Spaced repetition algorithm validation
- **1,577 automated checks** under Node (Preact SSR + simulated DOM)

> **Note**: No testing on real browsers or physical devices has been performed. Some linguistic forms remain simplified and regional variants exist.

## Grammar Audio Validation

`grammar-test.html` is a standalone page for human validation of 14 grammar examples generated locally with OmniVoice (`arq`, 32 diffusion steps). It provides audio playback, validation statuses, comments, filters, and JSON export. Reviews are stored only in the browser's `localStorage`.

The exported review and a subsequent explicit user confirmation validate all 14 WAV files. All 14 are now playable directly in the **Grammar** tab, including `dari` (`possession-ma`). The original export is preserved and the later validation of `dari` is traced in `data/grammar-test.json`. The other vocabulary and alphabet audio files are unchanged. OmniVoice weights are licensed under CC-BY-NC 4.0; check attribution and non-commercial terms before use.

Run the local server from the repository root:

```bash
python3 -m http.server 8080 --directory darjalingo_src
```

Then open `http://localhost:8080/grammar-test.html`.

To regenerate the samples, install Python dependencies (`torch`, `omnivoice`, `numpy`, and `soundfile`), then run:

```bash
python3 controles/generer-grammaire-omnivoice.py --language arq --steps 32
```

The script updates `data/audio.json` and writes `controles/RAPPORT-GRAMMAR-OMNIVOICE.json`.

## Conjugation Audio Validation

`conjugation-test.html` provides human validation for 149 unique WAV files covering the 168 cells of the **Conjugation** tab. The audios were generated locally with OmniVoice (`arq`, 32 diffusion steps), and identical forms share the same file. Buttons in the tab are usable immediately: orange means **pending validation**, while green means **validated**.

All 149 audios were explicitly validated by the user on 2026-12-27 and are permanently playable in the **Conjugation** tab with green buttons. Every cell now displays its Arabic transcription next to the Latin transliteration, including feminine and future forms. The global audio validation is traced in `data/conjugation-test.json`; the Arabic transcriptions remain marked as composed (`textStatus: "compose"`), with linguistic review tracked separately. The validation page provides status, verb, tense, and text filters, comments, local storage, and JSON export. The future prefix is `douk (دوك)`.

To regenerate the samples, install Python dependencies (`torch`, `omnivoice`, `numpy`, and `soundfile`), then run:

```bash
python3 controles/generer-conjugaison-omnivoice.py --language arq --steps 32 --batch-size 8
```

The script resumes valid files, retries empty audios individually, updates `data/audio.json`, and writes `controles/RAPPORT-CONJUGATION-OMNIVOICE.json`.

## License

See the [LICENSE](LICENSE) file.
