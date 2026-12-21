# AGENTS.md — darjalingo

## Projet

**darjalingo** est une application Web statique d'apprentissage de l'arabe algérien (darija) pour francophones. Elle fonctionne entièrement côté client, sans backend, sans CDN et sans build requis au déploiement.

- **Contenu** : 666 fiches de vocabulaire, 116 phrases, 28 lettres, 111 leçons, 883 audios
- **Onglets** : Leçons, Révisions, Alphabet, Grammaire, Conjugaison
- **Déploiement** : dépôt du dossier `darjalingo_src/` complet sur Netlify Drop (chemins relatifs)

## Architecture

- **Frontend** : Preact + preact/hooks, servis localement depuis `darjalingo_src/vendor/` (aucun CDN)
- **Point d'entrée** : `darjalingo_src/index.html` charge `vendor/preact.min.js`, `vendor/hooks.umd.js`, `app.js`, puis `bootstrap.js`
- **Bootstrapping** : `bootstrap.js` fetch les 5 fichiers JSON dans `data/`, valide leur structure, puis appelle `window.startDarija({ VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, AUDIO, ALPHABET_AUDIO })`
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
│   │   ├── vocab.json       # 666 fiches (i, fr, ar, la, th, ex, ls)
│   │   ├── sentences.json   # 116 phrases
│   │   ├── alphabet.json    # 28 lettres
│   │   ├── unit-order.json  # Ordre des 12 unités thématiques
│   │   └── audio.json       # Manifeste audio (fichier, sha256, bytes)
│   ├── vendor/
│   │   ├── preact.min.js
│   │   └── hooks.umd.js
│   ├── audio/
│   │   ├── vocab/           # 666 mp3
│   │   ├── alphabet/        # 28 opus
│   │   ├── grammar/         # 14 mp3 (exemples de l'onglet Grammaire, TTS Mistral)
│   │   └── conjugation/     # 175 mp3 (infinitifs + formes, TTS Mistral)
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

### `audio.json`
```json
{
  "vocab":       { "<id>": { "file": "audio/vocab/<id>.mp3", "sha256": "...", "bytes": 0 } },
  "alphabet":    [ { "file": "audio/alphabet/letter-XX.opus", "sha256": "...", "bytes": 0 } ],
  "grammar":     { "gram-<g>-<e>": { "file": "audio/grammar/gram-<g>-<e>.mp3", "sha256": "...", "bytes": 0 } },
  "conjugation": { "conj-<inf>-<temps>-<i>": { "file": "audio/conjugation/conj-<inf>-<temps>-<i>.mp3", "sha256": "...", "bytes": 0 } }
}
```
Les audios `grammar`/`conjugation` sont générés par Mistral Voxtral TTS depuis le texte **arabe** de `app.js` (voir `controles/generate-tts-audio.mjs`) et joués via les boutons 🔊 des onglets Grammaire et Conjugaison (`GRAMMAR_AUDIO` / `CONJ_AUDIO` passés à `startDarija` par `bootstrap.js`).

### `localStorage` — clé `darija-v3`
Progression utilisateur : cartes SRS (boîte, échéance, compteurs), leçons terminées, leçons débloquées, statistiques de pratique quotidienne. Version de contenu dans `contentV` (actuellement `2`).

## Contrôle qualité

Les rapports dans `controles/` documentent les vérifications automatiques :

- **TTS** : 314 correspondances textuelles validées, 380 cas nécessitant une écoute humaine (la transcription automatique est peu fiable sur le darija et les mots isolés — un cas signalé n'est pas nécessairement une erreur)
- **SRS** : validation de l'algorithme de répétition espacée (intervalles `IV = [0,1,2,4,7,15,30,60]` jours)
- Les contrôles passent sous Node avec SSR Preact et DOM simulé — **ce ne sont pas des tests sur navigateur ou appareil réel**

## Commandes

### Visualiser localement
Un serveur HTTP est requis (le double-clic sur `index.html` ne fonctionne pas à cause du fetch des JSON) :

```bash
python3 -m http.server 8080 --directory darjalingo_src
# puis ouvrir http://localhost:8080
```

### Contrôles qualité (Node + jsdom, DOM simulé — pas un navigateur réel)
```bash
node controles/controle-app.mjs        # 49 contrôles : syntaxe, JSON, sha256 des 883 audios, rendu des onglets
node controles/generate-tts-audio.mjs  # régénère les audios grammaire/conjugaison (clé API dans .env, jamais commitée)
# options : --force (tout régénérer), TTS_VOICE=<voice_id> (défaut voice_479)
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
- Les rapports TTS signalent des cas nécessitant une écoute humaine.
