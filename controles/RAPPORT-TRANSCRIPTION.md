# Rapport de vérification — transcriptions arabe / arabizi (vocab.json)

Date : 2025-12-23. Périmètre : 666 fiches de `darjalingo_src/data/vocab.json` (671 après corrections).
Références croisées : `refs/Algerian_Darija_(1).apkg` (335 notes), `refs/Arabe_algrien_-_Franais__Premiers_200_mots(1).apkg` (200 notes), `refs/dictionnaire-algerien-francais.pdf`.

## 0. Actions prises (validées par l'utilisateur le 2025-12-23)

**50 changements appliqués à vocab.json** (666 → 671 fiches) — sauvegarde avant modification : `/tmp/darija-refs/vocab.backup.json`.

1. **6 erreurs corrigées** (§3) : dar-0186 ar→`مْرَا` ; dar-0176 ar→`جَدَّة` + la→`jedda` ; dar-0092 ar→`مَرّ` + la→`merr` (source dict : amer = morr) ; dar-0000 la→`sa7a` ; alg-0032 la→`b9a 3la 5ir` ; dar-0169 ar→`طفَل` + la→`tfel`.
2. **5 fiches à trous `___` supprimées** : dar-0031, dar-0045, dar-0223, dar-0225, dar-0231.
3. **Notation à point supprimée** : 10 fiches dupliquées en variante 1 / variante 2 (ids suffixe `b`, même `ls`, `fr` marqué « (variante 1/2) ») : alg-0009, alg-0114, alg-0085, alg-0161, alg-0171, alg-0131, alg-0113, alg-0087, alg-0105, alg-0174. ⚠️ `alg-0087b` « viluwat » est une transcription mécanique de `vilu.wat`, **à valider par un locuteur**.
4. **30 harmonisations** (forme alg- retenue, 1re variante) : voir liste complète dans l'historique git du script `/tmp/darija-refs/transform_vocab.py`. Décisions spécifiques : mer → `le-b7ar` partout ; b1-126 « santé » → `sa7a`.
5. **app.js** : `totalLessons` calculé sur les ls réels (évite une leçon fantôme avec 671 fiches). `CONTENT_VERSION` laissé à 2 — **bumper à 3 réinitialiserait la progression des utilisateurs existants**, décision à prendre séparément.

Impact leçons : 111 leçons conservées ; répartition 101 leçons × 6 cartes, 6 × 7, 3 × 5, 1 × 8. Contrôle qualité : 44/44 PASS (Node + jsdom, DOM simulé).

---


## 1. Structure — conforme

- 666/666 fiches ont un champ `ar` (arabe) et un champ `la` (arabizi) remplis.
- 279 fiches utilisent les chiffres arabizi (3, 5, 7, 9).
- 471/666 fiches recoupées par l'arabe dans les refs Anki ; 180 comparaisons strictes (français ET arabe identiques) : **126 accords exacts de translittération**, le reste s'explique par des conventions différentes (voir §4) — pas des erreurs.

## 2. Convention arabizi constatée dans vocab.json (à documenter)

| Arabe | Arabizi projet | Refs Anki (P200/AD) |
|-------|----------------|---------------------|
| ع | 3 | ʿ / ‛ / ε |
| ح | 7 | ḥ / H majuscule |
| خ | 5 | kh / ḫ |
| ق | 9 | q |
| ص | s | ṣ (→9) |
| ط | t | ṭ (→9) |
| ض | d | ḍ |
| ظ | z | ẓ |
| voyelle longue | doublée : aa, ee, oo, ii | macron : ā, ī, ū |

Les deux systèmes sont valides ; le projet a fait ses propres choix. **Aucun mélange de conventions n'a été détecté à l'intérieur de vocab.json** (ex. : ق est toujours 9, jamais q).

## 3. Erreurs probables (à corriger en priorité)

| ID | Français | Arabe actuel | la actuel | Problème |
|----|----------|--------------|-----------|----------|
| dar-0186 | femme | مْرَ | mara | Arabe incomplet : il manque le ا final → مْرَا / مرا |
| dar-0176 | grand-mère | جَدَّ | jeda | Arabe incomplet : devrait être جَدَّة (jedda) ; le la « jeda » ne correspond pas |
| dar-0092 | amer | مَرْ | mir | Incohérence ar/la : مَرْ se lit « mar », pas « mir » ; vérifier le mot (amer = مرّ « merr ») |
| dar-0000 | salut | صَحَ | saha | Même arabe que dar-0004 (« merci », sa7a) : le ح doit donner 7 → **sa7a**, pas saha |
| alg-0032 | au revoir | بقى على خير | `b9a.i \| b9aw 3la 5ir, b es-slama` | Champ la cassé : pipe + virgule + deux expressions mélangées |
| dar-0169 | enfant | طْفَلْ | tfal | طفل se prononce « tfel » (cf. alg-0055) ; les sukuns forcés donnent un « tfal » douteux |

## 4. Contradictions internes — même arabe, transcriptions différentes (~30 groupes)

Deux familles :

**a) Voyelles longues/courtes et article** (même mot, orthographes concurrentes) — choisir une forme canonical :
- bonjour : `sba7 el-5ir` (alg-0008) vs `sbaa7 il-5eyr` (dar-0039)
- aujourd'hui : `el-yum` (alg-0102, alg-0269) vs `il-yoom` (dar-0317) — **présence aussi d'un doublon exact alg-0102/alg-0269**
- non : `lala` (alg-0005) vs `laala` (dar-0008)
- ici : `hna` (alg-0058) vs `hinaa` (dar-0013)
- eau : `el-ma` (alg-0141) vs `il-maa` (dar-0213)
- bon : `mli7` (alg-0006, dar-0156) vs `mlee7` (dar-0110)
- nouveau : `jdid` (alg-0095) vs `jdeed` (dar-0117)
- grand : `kbir` (alg-0038) vs `kbeer` (dar-0078, dar-0120)
- petit : `sghir` (alg-0096) vs `sgheer` (dar-0083, dar-0129)
- chaud : `s5un` (alg-0098) vs `s5oon` (dar-0295)
- froid : `bared` (alg-0097) vs `baard` (dar-0291)
- facile : `sahel` (alg-0192) vs `saahel` (dar-0104)
- cher : `ghali` (alg-0175) vs `ghaalee` (dar-0106)
- vieux : `9dim` (alg-0193) vs `9deem` (dar-0119)
- couteau : `mus` (alg-0127) vs `moos` (dar-0192)
- je n'ai pas compris : `ma-fhemt-ch` (alg-0079) vs `maa f-hamtsh` (dar-0058)
- mauvais : `machi mli7` (alg-0041, dar-0158) vs `maashee mlee7` (dar-0098)
- merci/santé : `sa7a` (alg-0010) vs `se7a` (b1-126) — même arabe صحة, sens différents, prononciations à trancher

**b) Couleurs : formes avec déclinaisons (alg-) vs forme simple (dar-)** — ex. rouge `7mer / 7emra | 7mura` (alg-0188) vs `7mar` (dar-0075) ; idem vert, bleu, blanc, noir, jaune. Les deux approaches coexistent : soit aplatir, soit généraliser les déclinaisons.

## 5. Conventions de format non documentées (à trancher)

| Convention | Nb fiches | Exemple | Question |
|------------|-----------|---------|----------|
| Pipe `\|` dans `la` | 37 | `5obza \| 5obz` (singulier\|pluriel), `tefla \| bnat` (synonymes) | Garder ? Séparer en fiches distinctes ? |
| Slash `/` dans `la` | 23 | `nta / nti` (m/f) | Garder ? |
| Notation à point `.i` `.at` `.t` `.wat` | 11 | `rak.i`, `tonobil.at`, `7ouma.t`, `vilu.wat` | **Pas de l'arabizi standard** — remplacer par `raki`, `tonobilat`, `7ouma`, `vilu` ? |
| Genre `(m)` `(f)` dans `la` | 19 | `mli7 (m)`, `el-ma (m.)` | Déplacer dans `fr` ou un champ dédié ? |
| Latin `(m)` `(f)` `/` dans `ar` | 7 | `هُوَ/هي`, `تقول / تقولي` | Le champ arabe devrait rester 100 % arabe |
| Fiches à trous `___` | 5 | dar-0031, dar-0045, dar-0223, dar-0225, dar-0231 | Ce sont des exercices, pas du vocab — les sortir de vocab.json ? |
| Doublons français | 45 | « aujourd'hui » ×3, « bonjour (matin) » ×2… | Dédupliquer ou assumer (variantes alg-/dar-/b1-) ? |

## 6. Recommandations

1. **Corriger les 6 erreurs** du §3.
2. **Choisir une forme canonical** par mot pour les contradictions du §4a (recommandation : garder les formes alg-, plus proches des refs P200, et aligner les dar-).
3. **Documenter la convention arabizi** du §2 dans AGENTS.md (elle est cohérente, c'est un choix légitime).
4. **Trancher les conventions de format** du §5 — en particulier la notation à point, qui n'est pas de l'arabizi et cassera toute réutilisation (TTS, recherche, exports).
5. Les écarts avec les refs Anki (§1) ne sont **pas** des erreurs : ce sont deux écoles de translittération. Ne pas « corriger » vocab pour l'aligner sur les diacritiques des refs.
