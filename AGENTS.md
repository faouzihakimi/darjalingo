# AGENTS.md — darjalingo

## Projet

**darjalingo** est une application Web statique d'apprentissage de l'arabe algérien (darija) pour francophones. Elle fonctionne entièrement côté client, sans backend, sans CDN et sans build requis au déploiement.

- **Contenu** : 666 fiches de vocabulaire, 116 phrases, 28 lettres, 111 leçons, 694 audios natifs et 163 WAV OmniVoice
- **Onglets** : Leçons, Révisions, Alphabet, Grammaire, Conjugaison
- **Déploiement** : dépôt du dossier `darjalingo_src/` complet sur Netlify Drop (chemins relatifs)

## Architecture

- **Frontend** : Preact + preact/hooks, servis localement depuis `darjalingo_src/vendor/` (aucun CDN)
- **Point d'entrée** : `darjalingo_src/index.html` charge `vendor/preact.min.js`, `vendor/hooks.umd.js`, `app.js`, puis `bootstrap.js`
- **Bootstrapping** : `bootstrap.js` charge les 7 fichiers JSON dans `data/`, valide leur structure, puis appelle `window.startDarija` avec les données et les manifestes audio Grammaire/Conjugaison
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
│   │   ├── audio.json       # Manifestes audio (fichier, sha256, bytes, durée)
│   │   ├── grammar-test.json # 14 exemples OmniVoice et validation des transcriptions
│   │   └── conjugation-test.json # 149 formes OmniVoice pour 168 cellules
│   ├── vendor/
│   │   ├── preact.min.js
│   │   └── hooks.umd.js
│   ├── audio/
│   │   ├── vocab/           # 666 mp3
│   │   ├── alphabet/        # 28 opus
│   │   ├── grammar/         # 14 WAV OmniVoice
│   │   └── conjugation/     # 149 WAV OmniVoice
│   └── assets/              # Icônes PWA, splash screens, logo
├── controles/               # Rapports de contrôle qualité (hors déploiement)
│   ├── RAPPORT-GRAMMAR-OMNIVOICE.json
│   ├── RAPPORT-CONJUGATION-OMNIVOICE.json
│   ├── RAPPORT-TTS.json     # Contrôle texte/audio (314 OK, 380 à écouter)
│   ├── RAPPORT-SRS.json     # Rapport système de répétition espacée
│   ├── RAPPORT-VALIDATION.json
│   ├── build-report.json
│   ├── LOGO-PREPARATION.json
│   └── refine-generated-results.json
├── tts_generation/           # Génération OmniVoice locale, scripts et notebook
│   ├── generer-grammaire-omnivoice.py
│   ├── generer-conjugaison-omnivoice.py
│   ├── omnivoice_getting_started.ipynb
│   └── README.md             # Démarrage local avec uv
├── pyproject.toml            # Dépendances Python et index PyTorch CPU
├── uv.lock                   # Versions des dépendances verrouillées par uv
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
  "vocab":    { "<id>": { "file": "audio/vocab/<id>.mp3", "sha256": "...", "bytes": 0 } },
  "alphabet": [ { "file": "audio/alphabet/letter-XX.opus", "sha256": "...", "bytes": 0 } ],
  "grammar":    { "<id>": { "file": "audio/grammar/<id>.wav", "sha256": "...", "bytes": 0 } },
  "conjugation": { "<id>": { "file": "audio/conjugation/<id>.wav", "sha256": "...", "bytes": 0 } }
}
```

### `localStorage` — clé `darija-v3`
Progression utilisateur : cartes SRS (boîte, échéance, compteurs), leçons terminées, leçons débloquées, statistiques de pratique quotidienne. Version de contenu dans `contentV` (actuellement `2`).

## Génération audio OmniVoice

### Méthode

- Les audios Grammaire et Conjugaison sont générés **localement** avec `k2-fsa/OmniVoice`, bibliothèque `omnivoice==0.2.1` — modèle d’environ 813 M de paramètres (812 921 057).
- La langue est `arq` (arabe algérien), avec 32 étapes de diffusion, la graine 42, le CPU en `float32` et cinq threads par défaut. Aucun GPU n’est requis.
- Le texte envoyé au modèle est le champ arabe `tts` de chaque item, jamais la translittération latine `display`. Les 163 WAV actuels utilisent la voix automatique, sans enregistrement de référence ; les futures générations utilisent le mode « voice design » avec alternance masculine/féminine.
- Le résultat est un WAV PCM 16 bits, mono, 24 kHz. L’application déployée reste statique : Python et OmniVoice ne sont nécessaires qu’à la génération, pas à l’écoute.
- Dépendances Python gérées exclusivement par **uv** dans `pyproject.toml` et `uv.lock` : `torch`/`torchaudio` 2.8.0 en wheels CPU, `omnivoice==0.2.1`, `numpy`, `soundfile`, et le groupe `dev` pour Jupyter. Au premier lancement, les poids sont téléchargés depuis Hugging Face et mis en cache localement.
- Les poids OmniVoice sont sous **CC-BY-NC 4.0** : conserver l’attribution et vérifier les conditions non commerciales avant toute utilisation.

### Commandes

```bash
uv sync --group dev

uv run python tts_generation/generer-grammaire-omnivoice.py \
  --language arq --steps 32 --seed 42 --device cpu --dtype float32 --threads 5

uv run python tts_generation/generer-conjugaison-omnivoice.py \
  --language arq --steps 32 --seed 42 --device cpu --dtype float32 --threads 5 --batch-size 8
```

- Le script Grammaire génère les items séquentiellement. Celui de Conjugaison utilise des lots de huit par défaut, avec nouvelle tentative individuelle pour les audios vides ou en échec et une durée de repli de 2 ou 3 secondes.
- La reprise est idempotente : un fichier existant est réutilisé si son SHA-256 correspond à `data/audio.json`. `--only <id...>` limite la sélection et `--force` force sa régénération.
- Pour les formes longues, utiliser des lots de 16 maximum. Ne pas lancer deux générateurs simultanément sur les mêmes fichiers.
- Les WAV sont écrits dans `darjalingo_src/audio/grammar/` et `darjalingo_src/audio/conjugation/`. Les scripts mettent à jour `data/audio.json` avec le chemin, le SHA-256, la taille, la durée et la fréquence, puis écrivent les rapports dans `controles/`. Sous Windows, `maxRssGiB` vaut `null` car le module Unix `resource` est absent, sans empêcher la génération.
- Conjugaison compte 149 formes uniques pour 168 cellules : les formes identiques partagent le même WAV. Le futur utilise le préfixe arabe `دوك`, correspondant à `douk`.

### Notebook interactif

```bash
uv run --group dev jupyter notebook tts_generation/omnivoice_getting_started.ipynb
```

Le notebook anglais `tts_generation/omnivoice_getting_started.ipynb` explique l’installation uv, la localisation du dépôt, le chargement du modèle, les paramètres CPU, trois exemples arabes avec alternance `male`/`female`, la sauvegarde et l’écoute WAV. Sa sortie par défaut est `tts_generation/output/`, modifiable avec `OMNIVOICE_OUTPUT_DIR`. Le guide `tts_generation/README.md` donne le démarrage rapide local.

### Alternance des voix — futures générations

- Par décision explicite de l’utilisateur le **2026-12-27**, toute nouvelle génération ou régénération OmniVoice doit alterner de façon équilibrée entre voix masculine et féminine. Les 163 WAV existants ne sont pas régénérés et conservent leur mode `auto`.
- La séquence commence par `male`, puis `female`, et se répète. Sur l’ensemble global des items en `voiceMode: "design"` dans les **deux manifestes**, l’écart entre les compteurs ne doit jamais dépasser **1**.
- `assign_voice_genders` attribue uniquement les items effectivement en attente de génération. Le genre est persisté dans `voiceGender`, avec `voiceMode: "design"`, et un instantané des compteurs globaux dans `voicePolicy.counts`, recalculé à partir des deux manifestes : une reprise ou une sélection `--only` conserve donc l’équilibre entre Grammaire et Conjugaison.
- La génération transmet `instruct="male"` ou `instruct="female"` — ou la liste correspondante pour un lot Conjugaison. Ce mode « voice design » ne nécessite aucun audio de référence.
- L’équilibrage porte sur les instructions envoyées au modèle. La perception effective de la voix reste un contrôle audio séparé, sans rouvrir la validation de la transcription.

### Validité des transcriptions

- Par décision explicite de l’utilisateur le **2026-12-27**, toutes les transcriptions utilisées avec OmniVoice sont **validées**, pour les contenus actuels **et les futures générations** : 14 en Grammaire, 149 en Conjugaison, puis toute nouvelle transcription OmniVoice.
- Leur champ est `textStatus: "valid"`. Ne pas demander de validation linguistique supplémentaire et ne pas les remettre à `compose`, `ambigu` ou `pending`.
- `previousTextStatus` conserve uniquement l’historique avant cette décision. Les métadonnées `textValidation`, `textValidatedAt` et `textValidationSource` tracent la règle.
- Les scripts appliquent cette règle lors de toute génération. Les pages `grammar-test.html` et `conjugation-test.html` restent des outils facultatifs d’écoute et de commentaire, pas une étape de validation linguistique obligatoire.
- La validation de la **prononciation audio** reste suivie séparément par `validationStatus`. Les 14 audios de Grammaire et les 149 de Conjugaison actuels sont validés ; un futur audio régénéré peut être réécouté sans rouvrir la validation de son texte.

### Repères d’exécution

- Grammaire : 14 WAV, 16,9 secondes audio, 243,733 secondes de génération initiale, pic mesuré de 2,443 GiB.
- Conjugaison : 149 WAV, 173,03 secondes audio, pic du rapport final de 2,535 GiB. Le temps cumulé du rapport inclut plusieurs reprises et n’est pas un benchmark isolé.
- Un CPU sans GPU convient ; prévoir environ 3 GiB de mémoire pour le modèle et les lots. Les rapports JSON dans `controles/` font foi pour les mesures détaillées.

## Contrôle qualité

Les rapports dans `controles/` documentent les vérifications automatiques :

- **TTS historique** : 314 correspondances textuelles validées et 380 cas à écouter sur les 694 audios natifs, hors politique des transcriptions OmniVoice (un cas signalé n'est pas nécessairement une erreur)
- **SRS** : validation de l'algorithme de répétition espacée (intervalles `IV = [0,1,2,4,7,15,30,60]` jours)
- Les contrôles passent sous Node avec SSR Preact et DOM simulé — **ce ne sont pas des tests sur navigateur ou appareil réel**

## Commandes

### Visualiser localement
Un serveur HTTP est requis (le double-clic sur `index.html` ne fonctionne pas à cause du fetch des JSON) :

```bash
python3 -m http.server 8080 --directory darjalingo_src
# puis ouvrir http://localhost:8080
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
- **Toute transcription utilisée avec OmniVoice est valide**, actuelle ou future : conserver `textStatus: "valid"` et ne pas réclamer de validation linguistique.
- **Toute future génération OmniVoice alterne `male` et `female` de façon équilibrée**, avec un écart maximal de 1 et persistance du genre pour les reprises.
- **Gérer les dépendances Python avec uv** (`pyproject.toml` et `uv.lock`), sans réintroduire `pip` ou des fichiers `requirements.txt` concurrent.

## Limites connues

- Aucun test réel sur navigateur ou téléphone physique n'a été effectué.
- Certaines formes hors du périmètre OmniVoice restent simplifiées, avec des variantes régionales. Les transcriptions OmniVoice ne sont plus concernées par une validation linguistique.
- Les rapports TTS historiques concernent les audios natifs, pas les transcriptions OmniVoice désormais validées.
