# AGENTS.md — darjalingo

## Projet

**darjalingo** est une application Web statique d'apprentissage de l'arabe algérien (darija) pour francophones. Elle fonctionne entièrement côté client, sans backend, sans CDN et sans build requis au déploiement.

- **Contenu** : 665 fiches de vocabulaire, 116 phrases, 28 lettres, 111 leçons et 585 fichiers audio : 382 fichiers `develop` (28 alphabet + 168 vocab + 14 grammaire MP3 + 172 conjugaison MP3) et 203 WAV OmniVoice (14 grammaire + 189 conjugaison)
- **Onglets** : Leçons, Révisions, Alphabet, Grammaire, Conjugaison
- **Déploiement** : dépôt du dossier `darjalingo_src/` complet sur Netlify Drop (chemins relatifs)

## Architecture

- **Frontend** : Preact + preact/hooks, servis localement depuis `darjalingo_src/vendor/` (aucun CDN)
- **Point d'entrée** : `darjalingo_src/index.html` charge `vendor/preact.min.js`, `vendor/hooks.umd.js`, `app.js`, puis `bootstrap.js`
- **Bootstrapping** : `bootstrap.js` charge les 7 fichiers JSON dans `data/`, valide leur structure, puis appelle `window.startDarija` avec les données, les MP3 `develop` (`GRAMMAR_AUDIO`/`CONJ_AUDIO`) et les WAV OmniVoice (`GRAMMAR_OMNIVOICE_AUDIO`/`CONJUGATION_OMNIVOICE_AUDIO`)
- **Application** : `app.js` expose `window.startDarija` — interface et logique métier (composants Preact, SRS, conjugaison, routage par onglets)
- **Onglets Grammaire/Conjugaison** : les textes, transcriptions arabes et WAV OmniVoice sont prioritaires dans l’interface principale
- **Exercices develop** : le bouton « Exercices version develop » conserve les quiz à choix multiples, la correction immédiate, le score final et le recommencement. Ils utilisent les constantes séparées `DEVELOP_GRAMMAR`/`DEVELOP_VERBS`, sans modifier la progression SRS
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
│   │   ├── vocab.json       # 665 fiches (i, fr, ar, la, th, ex, ls)
│   │   ├── sentences.json   # 116 phrases
│   │   ├── alphabet.json    # 28 lettres
│   │   ├── unit-order.json  # Ordre des 12 unités thématiques
│   │   ├── audio.json       # Manifestes audio (fichier, sha256, bytes, durée)
│   │   ├── grammar-test.json # 14 exemples OmniVoice et validation des transcriptions
│   │   └── conjugation-test.json # 189 formes OmniVoice pour 216 cellules
│   ├── vendor/
│   │   ├── preact.min.js
│   │   └── hooks.umd.js
│   ├── audio/
│   │   ├── vocab/           # 168 mp3 develop
│   │   ├── alphabet/        # 28 opus (enregistrements d’origine)
│   │   ├── grammar/         # 14 mp3 develop + 14 WAV OmniVoice
│   │   └── conjugation/     # 172 mp3 develop + 189 WAV OmniVoice
│   └── assets/              # Icônes PWA, splash screens, logo
├── controles/               # Contrôles actifs et rapports (hors déploiement)
│   ├── controle-app.mjs     # Contrôles Node + jsdom
│   ├── RAPPORT-APP.json     # Rapport généré par controle-app.mjs
│   ├── RAPPORT-SRS.json     # Rapport du système de répétition espacée
│   ├── RAPPORT-CONJUGAISON-REFS.md # Audit des références de conjugaison develop
│   ├── RAPPORT-GRAMMAR-OMNIVOICE.json
│   ├── RAPPORT-CONJUGATION-OMNIVOICE.json
│   ├── validation-grammar-conjugation.html   # Validation manuelle des MP3 develop
│   ├── validation-grammar-conjugation-data.json
│   └── validation-grammaire-omnivoice-arq.json # Export OmniVoice initial
├── tts_generation/          # Génération OmniVoice locale, scripts et notebook
│   ├── generer-grammaire-omnivoice.py
│   ├── generer-conjugaison-omnivoice.py
│   ├── omnivoice_getting_started.ipynb
│   └── README.md            # Démarrage local avec uv
├── pyproject.toml           # Dépendances Python et index PyTorch CPU
├── uv.lock                  # Versions des dépendances verrouillées par uv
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
  "vocab":              { "<id>": { "file": "audio/vocab/<id>.mp3", "sha256": "...", "bytes": 0 } },
  "alphabet":           [ { "file": "audio/alphabet/letter-XX.opus", "sha256": "...", "bytes": 0 } ],
  "grammar":            { "gram-<g>-<e>": { "file": "audio/grammar/gram-<g>-<e>.mp3", "sha256": "...", "bytes": 0 } },
  "conjugation":        { "conj-<inf>-<temps>-<i>": { "file": "audio/conjugation/conj-<inf>-<temps>-<i>.mp3", "sha256": "...", "bytes": 0 } },
  "grammarOmnivoice":   { "<id>": { "file": "audio/grammar/<id>.wav", "sha256": "...", "bytes": 0 } },
  "conjugationOmnivoice": { "<id>": { "file": "audio/conjugation/<id>.wav", "sha256": "...", "bytes": 0 } }
}
```

- `alphabet` : 28 opus d'origine, joués dans l'onglet Alphabet.
- `vocab` : 168 entrées. Réutilisation directe autorisée par le locuteur ; **clonage de voix interdit**. Priorité de source : audio Premiers_200 > guides `refs/` > transcription. L'API TTS n'accepte **aucun** paramètre de débit (`rate`/`speed`/`instruction` refusés) : le rate se règle en post-traitement `ffmpeg atempo` depuis les bruts conservés (`/tmp/darija-refs/tts_raw/`). Les fiches sans entrée `vocab` n'ont pas de bouton 🔊 ; `playCard()` bascule sur `speak()`.
- `grammar` et `conjugation` : 14 et 172 MP3 `develop`, conservés dans le dépôt et dans le manifeste sans être remplacés par OmniVoice. Ils restent écoutables via `controles/validation-grammar-conjugation.html`. Après le retour d'écoute, 54 fichiers ont été retouchés avec 48 synthèses Voxtral Mini TTS 3.1 (voix Maryam `voice_479`) et 6 copies de doublons. `conj-hder-future-4` conserve sa version précédente après un refus guardrail Mistral (code 1920). Le silence initial de `conj-ra7-present-0` a été réduit avec FFmpeg. `gram-3-0` utilise l'extrait Anki `Premiers_200/137`.
- `grammarOmnivoice` et `conjugationOmnivoice` : 14 et 189 WAV joués par les boutons des onglets principaux (`GRAMMAR_OMNIVOICE_AUDIO`/`CONJUGATION_OMNIVOICE_AUDIO`). Les scripts OmniVoice modifient uniquement ces deux clés et ne touchent pas aux MP3 `develop`.
- Dans la famille MP3 `develop`, les infinitifs `hder`, `kal`, `khedem` et `dir` sont régénérés. Les MP3 de `ra7`, `rak` et `3and` sans infinitif sont conservés selon le manifeste `develop`. Pour « être », chaque futur MP3 réutilise le `present` du même index ; `conj-rak-inf` est retiré. Les anciens futurs `ra7` et les anciennes entrées `kane` restent exclus. Ces choix ne modifient pas les textes et WAV OmniVoice affichés dans l'onglet principal.
- Page de vérification manuelle : `controles/validation-grammar-conjugation.html`.

### `localStorage` — clé `darija-v3`

Progression utilisateur : cartes SRS (boîte, échéance, compteurs), leçons terminées, leçons débloquées, statistiques de pratique quotidienne (`practice`) et leçons validées par jour (`lessonPractice`). Version de contenu dans `contentV` (actuellement `2`). Le champ et le bouton de partage de série sont désactivés tant que `dailyLessonDone` est faux ; une révision seule ne débloque pas le partage.

Notification quotidienne facultative : le bouton de l’onglet Leçons demande l’autorisation du navigateur. Si la série est en danger, une notification système est envoyée à 8 h ou à la première ouverture après 8 h, uniquement pendant que l’application est ouverte ; aucun backend push ne la délivre lorsque l’application est fermée. La clé `darija-daily-notification-day` déduplique les envois par date locale et un clic sur la notification ouvre la prochaine leçon.

## Génération audio OmniVoice

### Méthode

- Les audios Grammaire et Conjugaison sont générés **localement** avec `k2-fsa/OmniVoice`, bibliothèque `omnivoice==0.2.1` — modèle d’environ 813 M de paramètres (812 921 057).
- La langue est `arq` (arabe algérien), avec 32 étapes de diffusion, la graine 42, le CPU en `float32` et cinq threads par défaut. Aucun GPU n’est requis.
- Le texte envoyé au modèle est le champ arabe `tts` de chaque item, jamais la translittération latine `display`. Les 149 WAV non régénérés utilisent la voix automatique, sans enregistrement de référence ; les 54 WAV régénérés ou nouveaux (14 manger et 40 dire/venir) utilisent le mode « voice design » avec alternance masculine/féminine.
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
- La reprise est idempotente : un fichier existant est réutilisé si son SHA-256 correspond à `data/audio.json`. `--only <id...>` limite la sélection et `--force` force sa régénération. Les entrées sont lues et écrites dans `grammarOmnivoice`/`conjugationOmnivoice`, jamais dans les groupes MP3 `develop`.
- Pour les formes longues, utiliser des lots de 16 maximum. Ne pas lancer deux générateurs simultanément sur les mêmes fichiers.
- Les WAV sont écrits dans `darjalingo_src/audio/grammar/` et `darjalingo_src/audio/conjugation/`. Les scripts mettent à jour `data/audio.json` avec le chemin, le SHA-256, la taille, la durée et la fréquence, puis écrivent les rapports dans `controles/`. Sous Windows, `maxRssGiB` vaut `null` car le module Unix `resource` est absent, sans empêcher la génération.
- Conjugaison compte 189 formes uniques pour 216 cellules : les formes identiques partagent le même WAV. Les verbes dire (`n9oul`) et venir (`nji`) ajoutent 40 formes uniques pour 48 cellules. Le futur utilise le préfixe arabe `دوك`, correspondant à `douk`.
- Correction manger du 2026-12-27 : infinitif `nakoul` / `ناكل`, présent et futur avec kaf (`nakoul`, `takoul`, `yakoul`, etc.), 14 WAV régénérés et leçons alignées. Les identifiants et noms de fichiers sont conservés pour la reprise. Le passé `klit` / `kal`, les MP3 et les exercices `develop` restent inchangés.

### Notebook interactif

```bash
uv run --group dev jupyter notebook tts_generation/omnivoice_getting_started.ipynb
```

Le notebook anglais `tts_generation/omnivoice_getting_started.ipynb` explique l’installation uv, la localisation du dépôt, le chargement du modèle, les paramètres CPU, trois exemples arabes avec alternance `male`/`female`, la sauvegarde et l’écoute WAV. Sa sortie par défaut est `tts_generation/output/`, modifiable avec `OMNIVOICE_OUTPUT_DIR`. Le guide `tts_generation/README.md` donne le démarrage rapide local.

### Alternance des voix — futures générations

- Par décision explicite de l’utilisateur le **2026-12-27**, toute nouvelle génération ou régénération OmniVoice doit alterner de façon équilibrée entre voix masculine et féminine. Les 149 WAV non régénérés conservent leur mode `auto`. Les 54 WAV régénérés ou nouveaux utilisent `voiceMode: "design"` : 14 pour manger (7 `male`, 7 `female`) et 40 pour dire/venir (20 `male`, 20 `female`), soit 27 voix `male` et 27 voix `female` au total.
- La séquence commence par `male`, puis `female`, et se répète. Sur l’ensemble global des items en `voiceMode: "design"` dans les **deux manifestes**, l’écart entre les compteurs ne doit jamais dépasser **1**.
- `assign_voice_genders` attribue uniquement les items effectivement en attente de génération. Le genre est persisté dans `voiceGender`, avec `voiceMode: "design"`, et un instantané des compteurs globaux dans `voicePolicy.counts`, recalculé à partir des deux manifestes : une reprise ou une sélection `--only` conserve donc l’équilibre entre Grammaire et Conjugaison.
- La génération transmet `instruct="male"` ou `instruct="female"` — ou la liste correspondante pour un lot Conjugaison. Ce mode « voice design » ne nécessite aucun audio de référence.
- L’équilibrage porte sur les instructions envoyées au modèle. La perception effective de la voix reste un contrôle audio séparé, sans rouvrir la validation de la transcription.

### Validité des transcriptions

- Par décision explicite de l’utilisateur le **2026-12-27**, toutes les transcriptions utilisées avec OmniVoice sont **validées**, pour les contenus actuels **et les futures générations** : 14 en Grammaire, 189 en Conjugaison, puis toute nouvelle transcription OmniVoice.
- Leur champ est `textStatus: "valid"`. Ne pas demander de validation linguistique supplémentaire et ne pas les remettre à `compose`, `ambigu` ou `pending`.
- `previousTextStatus` conserve uniquement l’historique avant cette décision. Les métadonnées `textValidation`, `textValidatedAt` et `textValidationSource` tracent la règle.
- Les scripts appliquent cette règle lors de toute génération. Les pages `grammar-test.html` et `conjugation-test.html` restent des outils facultatifs d’écoute et de commentaire, pas une étape de validation linguistique obligatoire.
- La validation de la **prononciation audio** reste suivie séparément par `validationStatus`. Les 14 audios de Grammaire et 135 audios de Conjugaison sont validés ; les 54 autres WAV de Conjugaison (14 manger présent/futur et 40 dire/venir) restent `pending` jusqu’à leur écoute, sans rouvrir la validation de leurs textes. Leur transcription reste `textStatus: "valid"`.

### Repères d’exécution

- Grammaire : 14 WAV, 16,9 secondes audio, 243,733 secondes de génération initiale, pic mesuré de 2,443 GiB.
- Conjugaison : 189 WAV, 10 408 956 octets et 216,68 secondes audio. Les 14 WAV manger totalisent 797 416 octets et 16,6 secondes ; les 40 ajouts dire/venir totalisent 2 090 720 octets, 43,52 secondes audio et 260,504 secondes de génération. Le rapport fusionné cumule 1 981,095 secondes de génération et mesure un pic de 2,701 GiB ; ce temps cumulé inclut les reprises précédentes et n’est pas un benchmark isolé.
- Un CPU sans GPU convient ; prévoir environ 3 GiB de mémoire pour le modèle et les lots. Les rapports JSON dans `controles/` font foi pour les mesures détaillées.

## Contrôle qualité

Les fichiers actifs dans `controles/` documentent les vérifications :

- **Application et audios** : `node controles/controle-app.mjs` — contrôles de syntaxe, JSON, intégrité des 382 fichiers `develop` et des 203 WAV OmniVoice, rendu des onglets OmniVoice et exercices `develop`.
- **SRS** : `RAPPORT-SRS.json` — validation de l’algorithme de répétition espacée (intervalles `IV = [0,1,2,4,7,15,30,60]` jours).
- **Conjugaison develop** : `RAPPORT-CONJUGAISON-REFS.md` — audit des références et choix de transcription.
- **Validation manuelle develop** : `controles/validation-grammar-conjugation.html` pour les MP3 conservés.
- **Écoute OmniVoice** : `darjalingo_src/grammar-test.html` et `darjalingo_src/conjugation-test.html` pour les WAV et leurs commentaires facultatifs.

Les contrôles passent sous Node avec SSR Preact et DOM simulé — **ce ne sont pas des tests sur navigateur ou appareil réel**.

## Commandes

### Visualiser localement

Un serveur HTTP est requis (le double-clic sur `index.html` ne fonctionne pas à cause du fetch des JSON) :

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory darjalingo_src
# puis ouvrir http://127.0.0.1:8080
```

Pour la page de validation Grammaire/Conjugaison, depuis la racine du dépôt :

```bash
python3 -m http.server 8081 --bind 127.0.0.1
# puis ouvrir http://127.0.0.1:8081/controles/validation-grammar-conjugation.html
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
- **Toute transcription utilisée avec OmniVoice est valide**, actuelle ou future : conserver `textStatus: "valid"` et ne pas réclamer de validation linguistique.
- **Toute future génération OmniVoice alterne `male` et `female` de façon équilibrée**, avec un écart maximal de 1 et persistance du genre pour les reprises.
- **Gérer les dépendances Python avec uv** (`pyproject.toml` et `uv.lock`), sans réintroduire `pip` ou des fichiers `requirements.txt` concurrent.
- **Toute nouvelle branche `vibe/` part de `origin/develop`**, après fetch, et non de `main`.
- **Toute pull request issue de ces branches cible `develop`**, jamais `main`.
- **Lors d’une fusion avec `develop`, conserver les deux familles audio** : MP3 dans `grammar`/`conjugation`, WAV dans `grammarOmnivoice`/`conjugationOmnivoice`, ainsi que les exercices `develop`.

## Limites connues

- Aucun test réel sur navigateur ou téléphone physique n'a été effectué.
- Certaines formes linguistiques restent simplifiées, avec variantes régionales. Les contenus OmniVoice affichés dans les onglets sont distincts des contenus `develop` utilisés par les exercices.
- Les transcriptions OmniVoice sont validées par décision explicite de l’utilisateur ; les MP3 et exercices `develop` sont conservés séparément.
- Hors fichiers audio disponibles, la prononciation de repli dépend de la synthèse vocale du navigateur (voix arabe pas toujours disponible).
