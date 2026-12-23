# Rapport — exploitation des audios Anki (pilote, 2025-12-23)

Contexte : suite à la suppression des audios TTS (seuls les 28 opus alphabet conservés), exploitation des paquets Anki de `refs/` comme source de **voix humaine native darija**. **Aucun clonage de voix** (refus du locuteur) : réutilisation directe autorisée + analyse acoustic pour paramétrer le TTS preset.

## Volet A — Intégration d'audios humains (pilote, 10 fiches)

**Mapping** : 448/671 fiches vocab ont un audio Anki correspondant (312 `Algerian_Darija` + 136 `Premiers_200`), par matching sur l'arabe normalisé. Fichier : `controles/mapping-vocab-anki.json`.

**Pilote intégré** (10 fiches, `darjalingo_src/audio/vocab/`) : alg-0000, alg-0005, alg-0008, alg-0009, alg-0010, dar-0000, dar-0007, dar-0038, dar-0040, dar-0042. Silences trimmés (marge 120 ms), encodage mp3 64 kbps mono 24 kHz. Détail : `controles/pilote-audio-report.json`.

**Mécanique restaurée** (minimale) :
- `bootstrap.js` recharge `audio.vocab` et passe `AUDIO` à `startDarija`
- `app.js` : `playCard(v)` joue `AUDIO[v.i]` si présent, **repli `speak()`** (synthèse navigateur) sinon ; bouton 🔊 **uniquement sur les fiches ayant un audio**, dans le navigateur d'unités (👁)
- `audio.json` : 10 entrées vocab (sha256 + bytes) + 28 alphabet

**Pour écouter** : `python3 -m http.server 8080 --directory darjalingo_src` → http://localhost:8080 → Leçons → 👁 (1re unité) → boutons 🔊. **Écoute humaine requise** : je ne peux pas écouter les fichiers moi-même.

Contrôle qualité : **45/45 PASS** (Node + jsdom, DOM simulé — pas un test navigateur réel), dont un check dédié « boutons 🔊 uniquement sur les fiches avec audio ».

## Volet B — Analyse acoustic pour paramétrer le TTS preset

391/448 audios analysés (`controles/analyse-anki-detail.json`, script `controles/analyse-audio-anki.py`, dépendances Python : `miniaudio`). **57 fichiers .opus non décodés** par miniaudio — à convertir avec ffmpeg si on veut les exploiter.

| Indicateur | Algerian_Darija (312) | Premiers_200 (79 analysés) |
|------------|----------------------|----------------------------|
| Durée utile médiane | 2,90 s | 0,54 s |
| Ratio parole (vs silence) | **51 %** | **87 %** |
| Débit médian | 1,05 syl/s | 2,17 syl/s |

**Recommandations TTS preset (voix « Maryam », sans clonage) :**
1. **Vitesse** : les voix natives darija de ces enregistrements sont posées (~1–2,2 syl/s). Tester un `rate` réduit côté TTS pour coller à cette prononciation (le repli navigateur `speak()` utilise déjà `rate=0.85`).
2. **Priorité source pour le volet A** : `Premiers_200` est nettement plus propre (87 % de parole utile vs 51 %) — privilégier ces enregistrements quand les deux paquets couvrent la même fiche, et trimmer systématiquement.
3. **L'analyse syllabique fine n'est pas fiable en l'état** : le compteur de pics d'énergie est sensible au bruit de fond (sur-comptage sur `Algerian_Darija`), et l'estimation syllabique depuis l'arabizi est fausse par construction (transcription partielle qui ne note pas toutes les voyelles, ex. `5der` = 1 groupe de voyelles mais 2 syllabes réelles). **Ne pas utiliser les écarts syllabiques pour corriger automatiquement les transcriptions** — tout au plus comme liste d'écoute ciblée.

## Limites

- Aucune écoute humaine effectuée par l'agent ; la qualité des 10 audios pilote reste à valider par toi.
- Le mapping repose sur l'arabe normalisé : des homographes peuvent partager un audio (ex. dar-0000 « salut » et alg-0010 « merci » partagent `saha_*.mp3`, même mot صَحَ).
- 57 opus non analysés ; le débit mesuré sur `Algerian_Darija` est probablement sous-estimé (bruit de fond compté comme parole par endroits, silence tronqué par endroits).
- Scripts Python dans `controles/` (le reste des contrôles est en Node) : dépendances `miniaudio`, `lameenc`, `mutagen` à installer (`pip install --user --break-system-packages`).

## Suite possible (non faite)

- Étendre le volet A aux 448 fiches mappées (avec arbitrage de source et trampage systématique), puis restaurer les boutons 🔊 dans les leçons.
- Convertir les 57 opus (ffmpeg) pour compléter l'analyse et le mapping.
- Régénérer les fiches restantes en TTS preset avec rate ajusté (script existant `controles/regenerer-audio-vocab.mjs`).
