# darjalingo

Static web app for learning Algerian Arabic (darija) for French speakers.

**🌐 Available online: [darjalingo.netlify.app](https://darjalingo.netlify.app/)**

## Features

- **664 vocabulary cards** organized into 12 thematic units and 111 lessons
- **116 useful phrases** with translations and transliterations
- **28 letters** of the Arabic alphabet with audio
- **336 audio files** (human recordings and archived TTS: vocabulary, alphabet, grammar and conjugation)
- **Spaced repetition system** (SRS) for long-term retention
- **Lesson and chapter validation** with at most two errors; chapter tests require 8 correct answers out of 10
- **Conjugation** of 7 essential verbs at 3 tenses, with feminine forms
- **Grammar and conjugation exercises** with multiple-choice questions, immediate feedback, final score and restart
- **Progress saved** locally in the browser (key `darija-v3`)
- **PWA**: installable on mobile with splash screen and icons

## Tabs

| Tab | Description |
|-----|-------------|
| **Lessons** | Structured path of 111 lessons; progression requires at most two errors |
| **Reviews** | Spaced repetition of due cards, with difficulty rating |
| **Alphabet** | The 28 Arabic letters with audio pronunciation |
| **Grammar** | Grammar reference sheets and 14 exercises |
| **Conjugation** | Conjugation tables for 7 verbs × 3 tenses, plus 21 exercises |

## Usage

### Online

Visit **[darjalingo.netlify.app](https://darjalingo.netlify.app/)** — no installation required.

### Locally

An HTTP server is required (double-clicking `index.html` will not work):

```bash
python3 -m http.server 8080 --directory darjalingo_src
```

Then open [http://localhost:8080](http://localhost:8080).

### Manual audio validation

From the repository root, start a second server for the Grammaire/Conjugaison validation page:

```bash
python3 -m http.server 8081
```

Then open [http://localhost:8081/controles/validation-grammar-conjugation.html](http://localhost:8081/controles/validation-grammar-conjugation.html).

### Deploy on Netlify Drop

1. Extract the archive (if applicable)
2. Drag and drop the complete `darjalingo_src/` folder onto [Netlify Drop](https://app.netlify.com/drop)
3. Do not drop `index.html` alone — keep `data/`, `vendor/`, `audio/`, `assets/` and `manifest.webmanifest` alongside it

No build, no API account, and no CDN are required for the deployed app.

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
│   ├── audio/               # 336 audio files (MP3 + Opus)
│   └── assets/              # PWA icons and splash screens
├── controles/               # Active quality controls and manual validation
│   ├── controle-app.mjs
│   ├── RAPPORT-APP.json
│   ├── RAPPORT-SRS.json
│   ├── RAPPORT-CONJUGAISON-REFS.md
│   ├── validation-grammar-conjugation.html
│   └── validation-grammar-conjugation-data.json
├── refs/                    # Anki, PDF and website references (not deployed)
├── AGENTS.md                # Instructions for AI agents
├── README.md
└── LICENSE
```

## Technology

- **Frontend**: [Preact](https://preactjs.com/) + preact/hooks (vendored, no CDN)
- **Data**: Static JSON files
- **Storage**: `localStorage` (user progress)
- **Audio**: MP3 files and Opus alphabet recordings, with fallback to browser speech synthesis
- **Deployment**: Static, compatible with Netlify Drop, GitHub Pages, or any static file host

## Quality Control

Run the automated checks with:

```bash
node controles/controle-app.mjs
```

The command performs **54 checks** covering syntax, JSON data, audio integrity, tab rendering and exercises. Reports and references are kept in `controles/`:

- `RAPPORT-APP.json`: generated application report
- `RAPPORT-SRS.json`: spaced repetition algorithm validation
- `RAPPORT-CONJUGAISON-REFS.md`: conjugation reference audit
- `validation-grammar-conjugation.html`: manual audio validation page

> **Note**: Checks run under Node with Preact SSR and a simulated DOM. No testing on real browsers or physical devices has been performed. Some linguistic forms remain simplified and regional variants exist.

## License

See the [LICENSE](LICENSE) file.
