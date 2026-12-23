# AGENTS.md — darjalingo

## Projet

**darjalingo** est une application Web statique d'apprentissage de l'arabe algérien (darija) pour francophones. Elle fonctionne entièrement côté client, sans backend, sans CDN et sans build requis au déploiement.

- **Contenu** : 671 fiches de vocabulaire, 116 phrases, 28 lettres, 111 leçons, 203 audios (28 alphabet + 175 vocab : 136 humains Premiers_200 + 39 TTS chapitre 1)
- **Onglets** : Leçons, Révisions, Alphabet, Grammaire, Conjugaison
- **Déploiement** : dépôt du dossier `darjalingo_src/` complet sur Netlify Drop (chemins relatifs)

## Architecture

- **Frontend** : Preact + preact/hooks, servis localement depuis `darjalingo_src/vendor/` (aucun CDN)
- **Point d'entrée** : `darjalingo_src/index.html` charge `vendor/preact.min.js`, `vendor/hooks.umd.js`, `app.js`, puis `bootstrap.js`
- **Bootstrapping** : `bootstrap.js` fetch les 5 fichiers JSON dans `data/`, valide leur structure, puis appelle `window.startDarija({ VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, AUDIO, ALPHABET_AUDIO })` (`AUDIO` = entrées `audio.vocab`, pilote 10 fiches)
- **Application** : `app.js` expose `window.startDarija` — toute l'interface et la logique y résident (composants Preact, SRS, conjugaison, routage par onglets)
- **Styles** : `styles.css` (minifié, une seule ligne)
- **Données** : fichiers JSON dans `darjalingo_src/data/`
- **Progression** : `localStorage` avec la clé `darija-v3` (avec repli en mémoire si le stockage échoue)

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
│   │   ├── vocab.json       # 671 fiches (i, fr, ar, la, th, ex, ls)
│   │   ├── sentences.json   # 116 phrases
│   │   ├── alphabet.json    # 28 lettres
│   │   ├── unit-order.json  # Ordre des 12 unités thématiques
│   │   └── audio.json       # Manifeste audio (fichier, sha256, bytes)
│   ├── vendor/
│   │   ├── preact.min.js
│   │   └── hooks.umd.js
│   ├── audio/
│   │   ├── alphabet/        # 28 opus (enregistrements d'origine)
│   │   └── vocab/           # 175 mp3 : 136 humains Premiers_200 + 39 TTS (chapitre 1, atempo 0.85)
│   └── assets/              # Icônes PWA, splash screens, logo
├── controles/               # Rapports de contrôle qualité (hors déploiement)
│   ├── RAPPORT-TTS.json     # Contrôle texte/audio (314 OK, 380 à écouter)
│   ├── RAPPORT-SRS.json     # Rapport système de répétition espacée
│   ├── RAPPORT-VALIDATION.json
│   ├── build-report.json
│   ├── LOGO-PREPARATION.json
│   └── refine-generated-results.json
├── vibe_context             # Contexte de reprise de développement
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

### Convention arabizi (champ `la`) — documentée le 2025-12-23

Chaque fiche associe son texte arabe (`ar`) à une translittération arabizi (`la`). Convention du projet (choix assumé, cohérent en interne, différent des refs Anki qui utilisent des diacritiques ṣ/ṭ/ḥ) :

| Arabe | `la` | | Arabe | `la` |
|-------|------|---|-------|------|
| ع | `3` | | ص | `s` |
| ح | `7` | | ط | `t` |
| خ | `5` | | ض | `d` |
| ق | `9` | | ظ | `z` |
| ش | `ch` | | voyelle longue | doublée : `aa`, `ee`, `oo`, `ii` |

Règles de format :
- **Pas de notation à point** (`.i`, `.at`) : les variantes de prononciation sont des fiches distinctes (id suffixe `b`, ex. `alg-0009` « wach rak » / `alg-0009b` « wach raki », champ `fr` marqué « (variante 1) » / « (variante 2) »).
- Le pipe `|` sépare singulier|pluriel ou synonymes (ex. `5obza | 5obz`) ; le slash `/` sépare les variantes masculin/féminin (ex. `nta / nti`). Conventions tolérées mais à éviter pour toute nouvelle fiche.
- Le champ `ar` reste 100 % arabe : pas de `(m)/(f)`, `/` ou latin dans ce champ.
- Une forme canonical par mot : en cas de doute, aligner sur la fiche `alg-` (voir `controles/RAPPORT-TRANSCRIPTION.md`).

### `audio.json`
```json
{
  "vocab":    { "<id>": { "file": "audio/vocab/<id>.mp3", "sha256": "...", "bytes": 0 } },
  "alphabet": [ { "file": "audio/alphabet/letter-XX.opus", "sha256": "...", "bytes": 0 } ]
}
```
- `alphabet` : 28 opus d'origine, joués dans l'onglet Alphabet.
- `vocab` : 175 fiches (136 audios humains `Premiers_200` trimmés via ffmpeg + 39 TTS `voxtral-mini-tts-3-0` voix `voice_479` avec `atempo=0.85`, chapitre 1). Réutilisation directe autorisée par le locuteur ; **clonage de voix interdit**. Priorité de source : audio Premiers_200 > guides `refs/` > transcription. L'API TTS n'accepte **aucun** paramètre de débit (`rate`/`speed`/`instruction` refusés) : le rate se règle en post-traitement `ffmpeg atempo` depuis les bruts conservés (`/tmp/darija-refs/tts_raw/`). Validation en cours : `controles/validation-ch1.html`. Les fiches sans entrée `vocab` n'ont pas de bouton 🔊 ; `playCard()` bascule sur `speak()`.

### `localStorage` — clé `darija-v3`
Progression utilisateur : cartes SRS (boîte, échéance, compteurs), leçons terminées, leçons débloquées, statistiques de pratique quotidienne. Version de contenu dans `contentV` (actuellement `2`).

## Contrôle qualité

Les rapports dans `controles/` documentent les vérifications automatiques :

- **SRS** : validation de l'algorithme de répétition espacée (intervalles `IV = [0,1,2,4,7,15,30,60]` jours)
- Les contrôles passent sous Node avec SSR Preact et DOM simulé — **ce ne sont pas des tests sur navigateur ou appareil réel**

Note : les anciens rapports TTS (`RAPPORT-TTS.json`) et le script `generate-tts-audio.mjs` sont obsolètes depuis la suppression des audios vocab/grammaire/conjugaison.

## Commandes

### Visualiser localement
Un serveur HTTP est requis (le double-clic sur `index.html` ne fonctionne pas à cause du fetch des JSON) :

```bash
python3 -m http.server 8080 --directory darjalingo_src
# puis ouvrir http://localhost:8080
```

### Contrôles qualité (Node + jsdom, DOM simulé — pas un navigateur réel)
```bash
node controles/controle-app.mjs        # 44 contrôles : syntaxe, JSON, sha256 des 28 audios alphabet, rendu des onglets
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
