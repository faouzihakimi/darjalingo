# AGENTS.md — darjalingo

## Projet

**darjalingo** est une application Web statique d'apprentissage de l'arabe algérien (darija) pour francophones. Elle fonctionne entièrement côté client, sans backend, sans CDN et sans build requis au déploiement.

- **Contenu** : 664 fiches de vocabulaire, 116 phrases, 28 lettres, 111 leçons, 382 audios (28 alphabet + 168 vocab + 14 grammaire + 172 conjugaison)
- **Onglets** : Leçons, Révisions, Alphabet, Grammaire, Conjugaison
- **Déploiement** : dépôt du dossier `darjalingo_src/` complet sur Netlify Drop (chemins relatifs)

## Architecture

- **Frontend** : Preact + preact/hooks, servis localement depuis `darjalingo_src/vendor/` (aucun CDN)
- **Point d'entrée** : `darjalingo_src/index.html` charge `vendor/preact.min.js`, `vendor/hooks.umd.js`, `app.js`, puis `bootstrap.js`
- **Bootstrapping** : `bootstrap.js` fetch les 5 fichiers JSON dans `data/`, valide leur structure, puis appelle `window.startDarija({ VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, AUDIO, ALPHABET_AUDIO, GRAMMAR_AUDIO, CONJ_AUDIO })`
- **Application** : `app.js` expose `window.startDarija` — interface et logique métier (composants Preact, SRS, conjugaison, routage par onglets)
- **Exercices** : les onglets Grammaire et Conjugaison proposent un bouton « Exercices » avec quiz à choix multiples, correction immédiate, score final et recommencement, sans modifier la progression SRS
- **Styles** : `styles.css` (minifié, une seule ligne)
- **Données** : fichiers JSON dans `darjalingo_src/data/`
- **Progression** : `localStorage` avec la clé `darija-v3` (avec repli en mémoire si le stockage échoue). Les leçons classiques et le test de chapitre sont validés avec au plus 2 erreurs ; le test de chapitre demande 8 bonnes réponses sur 10

## Structure des fichiers

```
darjalingo/
├── darjalingo_src/          # Application déployable (source de vérité)
│   ├── index.html           # Point d'entrée HTML
│   ├── app.js               # Interface + logique métier (window.startDarija)
│   ├── bootstrap.js         # Chargement et validation des données JSON
│   ├── styles.css           # Styles (minifiés)
│   ├── manifest.webmanifest # PWA manifest
│   ├── data/
│   │   ├── vocab.json       # 664 fiches (i, fr, ar, la, th, ex, ls)
│   │   ├── sentences.json   # 116 phrases
│   │   ├── alphabet.json    # 28 lettres
│   │   ├── unit-order.json  # Ordre des 12 unités thématiques
│   │   └── audio.json       # Manifeste audio (fichier, sha256, bytes)
│   ├── vendor/
│   │   ├── preact.min.js
│   │   └── hooks.umd.js
│   ├── audio/
│   │   ├── alphabet/        # 28 opus (enregistrements d'origine)
│   │   ├── vocab/           # 168 mp3
│   │   ├── grammar/         # 14 mp3
│   │   └── conjugation/     # 172 mp3
│   └── assets/              # Icônes PWA, splash screens, logo
├── controles/               # Contrôles actifs (hors déploiement)
│   ├── controle-app.mjs     # Contrôles Node + jsdom
│   ├── RAPPORT-APP.json     # Rapport généré par controle-app.mjs
│   ├── RAPPORT-SRS.json     # Rapport du système de répétition espacée
│   ├── RAPPORT-CONJUGAISON-REFS.md # Audit des références de conjugaison
│   ├── validation-grammar-conjugation.html   # Page de validation manuelle
│   └── validation-grammar-conjugation-data.json
├── refs/                    # Sources Anki, PDF et site (hors déploiement)
└── LICENSE
```

## Données — schémas

### `vocab.json` (array d'objets)

| Champ | Type   | Description                                    |
|-------|--------|------------------------------------------------|
| `i`   | string | Identifiant unique (ex: `alg-0008`, `dar-0038`, `b1-106`) |
| `fr`  | string | Traduction française                           |
| `ar`  | string | Texte arabe                                    |
| `la`  | string | Translittération latin                         |
| `th`  | string | Thème (doit correspondre à `unit-order.json`)  |
| `ls`  | number | Index de leçon (0–665, 6 cartes par leçon)     |
| `ex`  | array  | Exemples `[darija, français]` (optionnel)      |

### Convention arabizi (champ `la`)

Chaque fiche associe son texte arabe (`ar`) à une translittération arabizi (`la`). Convention du projet, cohérente en interne et différente des références Anki qui utilisent des diacritiques ṣ/ṭ/ḥ :

| Arabe | `la` | | Arabe | `la` |
|-------|------|---|-------|------|
| ع | `3` | | ص | `s` |
| ح | `7` | | ط | `t` |
| خ | `5` | | ض | `d` |
| ق | `9` | | ظ | `z` |
| ش | `ch` | | voyelle longue | doublée : `aa`, `ee`, `oo`, `ii` |

Règles de format :

- **Pas de notation à point** (`.i`, `.at`) : les variantes de prononciation sont des fiches distinctes (id suffixe `b`, ex. `alg-0009` « wach rak » / `alg-0009b` « wach raki », champ `fr` marqué « (variante 1) » / « (variante 2) »).
- Le pipe `|` sépare singulier|pluriel ou synonymes ; le slash `/` sépare les variantes masculin/féminin. Conventions tolérées mais à éviter pour toute nouvelle fiche.
- Le champ `ar` reste 100 % arabe : pas de `(m)/(f)`, `/` ou latin dans ce champ.
- Une forme canonical par mot : en cas de doute, aligner sur la fiche `alg-`.

### `audio.json`

```json
{
  "vocab":       { "<id>": { "file": "audio/vocab/<id>.mp3", "sha256": "...", "bytes": 0 } },
  "alphabet":    [ { "file": "audio/alphabet/letter-XX.opus", "sha256": "...", "bytes": 0 } ],
  "grammar":     { "gram-<g>-<e>": { "file": "audio/grammar/gram-<g>-<e>.mp3", "sha256": "...", "bytes": 0 } },
  "conjugation": { "conj-<inf>-<temps>-<i>": { "file": "audio/conjugation/conj-<inf>-<temps>-<i>.mp3", "sha256": "...", "bytes": 0 } }
}
```

- `alphabet` : 28 opus d'origine, joués dans l'onglet Alphabet.
- `vocab` : 168 entrées. Réutilisation directe autorisée par le locuteur ; **clonage de voix interdit**. Priorité de source : audio Premiers_200 > guides `refs/` > transcription. L'API TTS n'accepte **aucun** paramètre de débit (`rate`/`speed`/`instruction` refusés) : le rate se règle en post-traitement `ffmpeg atempo` depuis les bruts conservés (`/tmp/darija-refs/tts_raw/`). Les fiches sans entrée `vocab` n'ont pas de bouton 🔊 ; `playCard()` bascule sur `speak()`.
- `grammar` et `conjugation` : 14 et 172 mp3 joués par les boutons 🔊 des onglets correspondants (`GRAMMAR_AUDIO`/`CONJ_AUDIO`). Après le retour d'écoute, 54 fichiers ont été retouchés avec 48 synthèses Voxtral Mini TTS 3.1 (voix Maryam `voice_479`) et 6 copies de doublons, en priorité avec l'arabizi mixte (`3→ع`, `5→خ`, `7→ح`, `9→ق`). `conj-hder-future-4` conserve sa version précédente après un refus guardrail Mistral (code 1920). Le silence initial de `conj-ra7-present-0` a été réduit avec FFmpeg. `gram-3-0` utilise l'extrait Anki `Premiers_200/137`.
- Les infinitifs `hder`, `kal`, `khedem` et `dir` sont régénérés et leurs boutons 🔊 sont conservés. Les MP3 et boutons de `ra7`, `rak` et `3and` sont supprimés. Pour « être », chaque futur réutilise le `present` du même index à texte identique ; `conj-rak-inf` est retiré. Les anciens futurs `ra7` et les anciennes entrées `kane` restent exclus.
- Page de vérification manuelle : `controles/validation-grammar-conjugation.html`.

### `localStorage` — clé `darija-v3`

Progression utilisateur : cartes SRS (boîte, échéance, compteurs), leçons terminées, leçons débloquées, statistiques de pratique quotidienne. Version de contenu dans `contentV` (actuellement `2`).

## Contrôle qualité

Les fichiers actifs dans `controles/` documentent les vérifications :

- **Application** : `node controles/controle-app.mjs` — 55 contrôles de syntaxe, JSON, intégrité audio, rendu des onglets et exercices.
- **SRS** : `RAPPORT-SRS.json` — validation de l'algorithme de répétition espacée (intervalles `IV = [0,1,2,4,7,15,30,60]` jours).
- **Conjugaison** : `RAPPORT-CONJUGAISON-REFS.md` — audit des références et choix de transcription.
- **Validation manuelle** : page Grammaire/Conjugaison avec lecture audio, filtres, notes locales et export JSON.

Les contrôles passent sous Node avec SSR Preact et DOM simulé — **ce ne sont pas des tests sur navigateur ou appareil réel**.

## Commandes

### Visualiser localement

Un serveur HTTP est requis (le double-clic sur `index.html` ne fonctionne pas à cause du fetch des JSON) :

```bash
python3 -m http.server 8080 --directory darjalingo_src
# puis ouvrir http://localhost:8080
```

Pour la page de validation Grammaire/Conjugaison, depuis la racine du dépôt :

```bash
python3 -m http.server 8081
# puis ouvrir http://localhost:8081/controles/validation-grammar-conjugation.html
```

### Contrôles qualité

```bash
node controles/controle-app.mjs
```

### Déployer

Déposer le dossier `darjalingo_src/` complet sur [Netlify Drop](https://app.netlify.com/drop). Ne pas déposer `index.html` seul — conserver `data/`, `vendor/`, `audio/`, `assets/` et `manifest.webmanifest` à côté.

## Contraintes

- **Ne pas modifier le canvas source sans demande explicite.**
- **Conserver les contenus, audios et mécaniques existants** lors des modifications.
- **Répondre en français**, directement et sans fioritures.
- **Ne pas présenter les tests simulés comme des tests sur appareil réel.**
- Chemins relatifs uniquement (déploiement Netlify Drop en sous-dossier possible).
- Aucune dépendance CDN — Preact et hooks sont vendorisés dans `vendor/`.
- Les identifiants de fiches (`i`) doivent rester uniques ; `bootstrap.js` les valide au chargement.
- Tout nouveau fichier audio doit être déclaré dans `data/audio.json` avec son sha256 et sa taille.

## Limites connues

- Aucun test réel sur navigateur ou téléphone physique n'a été effectué.
- Certaines formes linguistiques restent simplifiées, avec variantes régionales et entrées à valider.
- La prononciation hors alphabet dépend de la synthèse vocale du navigateur (voix arabe pas toujours disponible).
