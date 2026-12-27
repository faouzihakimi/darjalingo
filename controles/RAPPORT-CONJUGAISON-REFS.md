# Vérification de la conjugaison — arabizi et arabe

Périmètre : 175 formes de `VERBS` dans `darjalingo_src/app.js` (7 verbes, infinitif + 3 temps × 8 personnes).

Sources consultées :

- site indiqué par `refs/website.txt` : `https://arabealgerien.blogspot.com/` ;
- pages `Passé`, `Présent/futur`, `Imparfait`, `Lexique` et `Voyageur` du même site, notamment les tableaux images `passe-D.PNG` et `presentfutur-C.PNG` ;
- `refs/dictionnaire-algerien-francais.pdf`, pages 2–4 (listes de verbes) ;
- `refs/Moroccan Arabic textbook 2011.pdf`, pages imprimées 46–67 et 102–103 (règles générales, pas un tableau algérien complet) ;
- notes des deux fichiers Anki de `refs/` (335 notes `Algerian_Darija` et 200 notes `Premiers_200`).

**État au moment de cet audit :** aucun contenu de `app.js` n'avait été modifié. Les écarts de transcription ne sont pas automatiquement des erreurs linguistiques : le projet utilise une arabizi phonétique, tandis que les refs emploient d'autres conventions.

**Mise à jour après audit :** à la demande de l'utilisateur, le marqueur du futur a ensuite été choisi comme `douk` / `دوك` (et non la recommandation historique `rah` / `راه`). Les textes correspondants ont été corrigés ; les 40 audios futurs obsolètes ont ensuite été supprimés à sa demande et retirés du manifeste audio.

**Mise à jour des audios :** les 40 futurs `douk` des verbes d'action ont été générés avec Voxtral Mini TTS 3.1 (voix Maryam `voice_479`) à partir de 35 textes uniques, puis 5 doublons ont été copiés. Les 9 formes manquantes de `rak` réutilisent les audios `present` à texte identique, sans nouvelle synthèse. Les 140 audios déjà présents sont conservés : la conjugaison compte désormais 175 audios pour 175 formes.

**Mise à jour « être » :** les refs confirment `kan` / `كان` comme infinitif, mais l'utilisateur a finalement choisi de présenter l'entrée comme `rak` / `راك`. Le présent et le futur utilisent désormais les mêmes formes inaccomplies `rani`, `rak`, `raki`, `rah`, `rahi`, `rana`, `rakoum`, `rahoum` avec leurs transcriptions arabes ; le passé conserve les formes `kount…` et la variante `kanou` / `كَانُوا`. Les 16 audios passé/present ont été renommés en `conj-rak-*` ; les 9 audios obsolètes de l’ancienne entrée `kane` (infinitif et futur) ont été retirés.

## 1. Erreur systémique certaine : marqueur du futur

Les verbes d'action `hder`, `kal`, `khedem`, `ra7` et `dir` ont chacun 8 formes au futur générées avec :

- arabizi actuel : `ra7 ...` ;
- arabe actuel : `رَاحْ ...`.

Or :

- la page **Présent/futur** du site présente `Rah` comme marqueur du futur à Alger et à l'Est ;
- `sentences.json` contient `rah nkoul.` avec `راه نقول.` (index 104) ;
- le lexique du site associe aussi `rah` à `راه`.

Les 40 formes générées confondaient donc `ra7` (verbe « aller ») et le marqueur du futur. La référence plaidait pour `rah` / `راه`, mais l'utilisateur a finalement demandé `douk` / `دوك`. Les textes ont été mis à jour avec ce choix ; les 40 audios correspondants obsolètes ont été supprimés à sa demande.

## 2. Racine de « manger » à trancher

Formes actuelles :

- infinitif : `kal` / `كال` ;
- passé 3ᵉ personne du masculin : `kal` / `كَالَ`.

Références :

- lexique du site : `manger = akul` / `آكُـل` ;
- tableau image du passé : `Manger : kla`, puis `klit`, `kliti`, `kla`, `klat`, `klina`, `klitou`, `klaou` ;
- tableau image du présent : `Manger : koul`, puis `nkoul`, `tkoul`, `tkouli`, `icoul`, `nkoulou`, `tkoulou`, `icoulou`.

Les formes présentes `nkoul`, `tkoul`, `tkouli`, `nkoulou` et `tkoulou` sont donc bien attestées. En revanche, la citation `kal` / `كال` ne correspond pas exactement aux formes de référence `akul`, `kla` ou `koul`. Il faut choisir une forme canonique avant de modifier l'infinitif et le passé 3ᵉ personne.

## 3. Terminaisons `u` / `ou`

Le tableau image du passé de « manger » donne explicitement `klitou` et `klaou`. L'application a `klitu` et `kalu`. La règle générale du site donne aussi `vous = racine + tou` et `ils/elles = infinitif + ou`.

| Verbe | Vous actuel | Forme attendue par la règle du site | Ils/elles actuel | Forme attendue par la règle du site |
|---|---|---|---|---|
| hder | `hdertu` | `hdertou` | `hedru` | `hedrou` |
| kal | `klitu` | `klitou` (tableau exact) | `kalu` | `klaou` (tableau exact) |
| khedem | `khedemtu` | `khedemtou` | `khedmu` | `khedmou` |
| ra7 | `ra7tu` | `ra7tou` | `ra7u` | `ra7ou` |
| dir | `dertu` | `dertou` | `daru` | `darou` |

Ces formes sont des écarts d'arabizi à harmoniser, pas la preuve que l'arabe est faux. Les refs elles-mêmes contiennent des variantes `u/ou`.

Au présent, la règle du site est également `nous/vous/ils = ... + ou`. L'application mélange :

- `nkoulou`, `tkoulou`, `ndirou`, `tdirou`, `ydirou` : terminaison `ou` présente ;
- `nahderu`, `tahderu`, `yahderu`, `nakhdemu`, `takhdemu`, `ykhdemu`, `nro7u`, `tro7u`, `yro7u` : terminaison `u` à harmoniser si l'on suit le site.

Les formes futures héritent de ces terminaisons.

## 4. Préfixe de la 3ᵉ personne : `y` contre `i`

Les tableaux du site utilisent `icoul`, `iqoul` et `irouh` pour « il ». L'application utilise `ykoul`, `yahder`, `ykhdem`, `yro7`, `ydir`, ainsi que les pluriels correspondants.

L'arabe `ي` peut être rendu `y` ou `i` selon les conventions ; il s'agit donc d'un **écart de convention à trancher**, pas d'une preuve d'erreur dans le champ arabe.

## 5. Arabe : points à valider par un locuteur

- Les formes du passé 3ᵉ personne `هَدَرْ`, `رَاحْ`, `خَدَمْ` et `دَارْ` portent un soukoun final. Les refs consultées ne donnent pas de graphie entièrement vocalisée équivalente ; il ne faut pas les corriger automatiquement sur cette seule observation.
- La page **Imparfait** du site donne `kannou` pour « ils/elles », alors que l'application a `kanou` / `كَانُوا` au passé. La page **Passé** générale utilise `infinitif + ou`, ce qui peut justifier `kanou`. Il faut préciser si l'onglet veut représenter le passé simple ou l'imparfait avant de choisir.
- Les suffixes de « avoir » au féminin (`3andek` pour « tu (f.) ») ne sont pas tranchés de manière concluante par les pages lisibles. Ne pas remplacer automatiquement par `3andik` sans référence native.
- Les variations `daret`/`darat`, `kanet`/`kanat`, `kane`/`kana` relèvent de la convention phonétique du projet ; elles ne sont pas des erreurs certaines.

## 6. Formes confirmées ou variantes à ne pas corriger automatiquement

- Les doublons « je » et « tu (m.) » comme `klit` sont confirmés par le tableau image du site : ne pas les distinguer artificiellement.
- `dir` / `دير` pour « faire » est confirmé par le lexique du site.
- `khedem` / `خدم` a la bonne racine arabe ; `khdem` du site et `khedem` de l'application sont des variantes phonétiques. Le `kh` du site est également attesté dans les Anki ; le `5` de `vocab.json` est une autre convention.
- `ra7` / `راح` est attesté dans le dictionnaire algérien et les Anki ; `rah`/`roh` sont des variantes régionales à documenter, pas une erreur automatique.
- `kount`, `kounti`, `kane`, `kanet`, `kounna` et `kountou` correspondent au tableau **Imparfait** du site.
- `nkoul`, `tkoul`, `tkouli`, `nkoulou`, `tkoulou`, `klit`, `kliti` et `klina` correspondent aux tableaux du site.
- `3andi` et `3andek` sont attestés dans le guide **Voyageur** du site.

## Actions recommandées ou déjà appliquées

1. Le marqueur du futur a été corrigé en `douk`/`دوك` selon la demande de l'utilisateur. Les 40 anciens audios `ra7` obsolètes restent supprimés ; les 40 futurs `douk` ont été ajoutés avec 35 synthèses Voxtral 3.1 et 5 copies de doublons.
2. Choisir la forme canonique de « manger » (`akul`, `kla` ou `koul` selon le temps) avant de modifier l'infinitif et le passé.
3. Harmoniser les terminaisons `u/ou` et le préfixe `y/i` selon une convention unique.
4. Faire valider les diacritiques arabe finaux, `kannou`/`kanou` et les suffixes féminins de « avoir » par un locuteur algérien.
5. Entrée « être » remplacée selon le choix de l'utilisateur : `rak` / `راك`, présent et futur en `rani…`, passé `kount…` ; les 16 audios passé/present sont conservés et les 9 formes manquantes réutilisent ces enregistrements à texte identique.
6. Retour d'écoute : 54 fichiers signalés ont été retouchés avec l'arabizi mixte (`3→ع`, `5→خ`, `7→ح`, `9→ق`), à partir de 48 synthèses exploitées et 6 copies de doublons. `conj-hder-future-4` conserve sa version précédente après le refus guardrail Mistral (code 1920). Les infinitifs `hder`, `kal`, `khedem` et `dir` sont régénérés ; les MP3 et boutons de `ra7`, `rak` et `3and` sont supprimés. La conjugaison compte désormais 172 audios actifs.
