#!/usr/bin/env node
/*
 * Contrôle qualité darjalingo — Node + jsdom.
 * DOM SIMULÉ (jsdom) : ce ne sont PAS des tests sur navigateur ou appareil réel.
 *
 * Usage : node controles/controle-app.mjs
 * Dépendance : jsdom, résolu depuis $DARIJA_DEPS_DIR (défaut : ~/.local/darjalingo-test-deps).
 */
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DEPS_DIR = process.env.DARIJA_DEPS_DIR || path.join(process.env.HOME, '.local', 'darjalingo-test-deps');
const require = createRequire(path.join(DEPS_DIR, 'index.js'));
const { JSDOM } = require('jsdom');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', 'darjalingo_src');

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} — ${name}${detail ? ' — ' + detail : ''}`);
}
const tick = () => new Promise(r => setTimeout(r, 40));

/* ---------- 1. Syntaxe ---------- */
for (const f of ['app.js', 'bootstrap.js']) {
  try {
    execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' });
    check(`Syntaxe ${f} (node --check)`, true);
  } catch (e) {
    check(`Syntaxe ${f} (node --check)`, false, String(e.stderr || e.message).slice(0, 300));
  }
}

/* ---------- 2. Données JSON ---------- */
const read = n => JSON.parse(readFileSync(path.join(ROOT, 'data', n + '.json'), 'utf8'));
let VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, audio;
try {
  VOCAB = read('vocab'); SENTENCES = read('sentences'); UNIT_ORDER = read('unit-order');
  ALPHABET = read('alphabet'); audio = read('audio');
  check('Lecture des 5 fichiers JSON', true);
} catch (e) {
  check('Lecture des 5 fichiers JSON', false, e.message);
  process.exit(1);
}

// Contrôles miroir de bootstrap.js
check('Structures de base (tableaux + audio.alphabet, audio.vocab optionnel)',
  Array.isArray(VOCAB) && Array.isArray(SENTENCES) && Array.isArray(UNIT_ORDER) &&
  Array.isArray(ALPHABET) && audio && Array.isArray(audio.alphabet) &&
  (audio.vocab === undefined || typeof audio.vocab === 'object'));
check('Identifiants de fiches uniques',
  new Set(VOCAB.map(v => v && v.i)).size === VOCAB.length,
  `${VOCAB.length} fiches`);
const vocabAudio = audio.vocab && typeof audio.vocab === 'object' ? audio.vocab : {};
const audioEntries = [...Object.values(vocabAudio), ...audio.alphabet, ...Object.values(audio.grammar || {}), ...Object.values(audio.conjugation || {})];
check('Manifeste audio : motif de fichier valide (miroir bootstrap.js)',
  audioEntries.every(e => e && typeof e.file === 'string' && /^(audio\/(vocab|alphabet|grammar|conjugation)\/)[A-Za-z0-9._-]+$/.test(e.file)));

// Contrôles supplémentaires (schémas AGENTS.md)
const themes = new Set(UNIT_ORDER);
const badTheme = VOCAB.filter(v => !themes.has(v.th));
check('Thèmes des fiches présents dans unit-order.json', badTheme.length === 0,
  badTheme.length ? badTheme.slice(0, 5).map(v => v.i + ':' + v.th).join(', ') : `${VOCAB.length} fiches OK`);
const badLs = VOCAB.filter(v => !Number.isInteger(v.ls) || v.ls < 0 || v.ls > 665);
check('Index de leçon ls dans [0, 665]', badLs.length === 0,
  badLs.length ? badLs.slice(0, 5).map(v => v.i).join(', ') : 'OK');
const vocabIds = new Set(VOCAB.map(v => v.i));
// Une lettre est valide si son renvoi v pointe vers une fiche existante,
// ou si elle n'a pas de v et porte les champs de repli prévus par l'app (ex/la/fr) — cf. app.js : « l.v ? VOCAB.find… : l ».
const badAlphaRef = ALPHABET.filter(a => a.v ? !vocabIds.has(a.v) : !(a.ex && a.la && a.fr));
check('Renvois alphabet → fiches vocab (ou repli ex/la/fr prévu par l\'app)', badAlphaRef.length === 0,
  badAlphaRef.length ? badAlphaRef.map(a => a.n).join(', ') : `${ALPHABET.length} lettres OK`);

// Convention « nahder » : voyelle du préfixe, sans trait d'union (verbe parler)
const laFields = [...VOCAB.map(v => v.la || ''), ...SENTENCES.map(s => s.d || '')];
check('Fiches : aucune forme « h-der » (trait d\'union) restante',
  !laFields.some(t => t.includes('h-der')));
check('Fiches : formes « tahder » / « nahdersh » / « ahder » présentes',
  laFields.some(t => t.includes('tahder il-ingleezeeya?')) &&
  laFields.some(t => t.includes('nahdersh')) &&
  laFields.some(t => t.includes('ahder bla3qel')));

// Intégrité des fichiers audio (sha256 + taille) — tous les groupes
let audioOk = 0; const audioBad = [];
const audioGroups = { vocab: vocabAudio, alphabet: audio.alphabet, grammar: audio.grammar || {}, conjugation: audio.conjugation || {} };
for (const [bucket, entries] of Object.entries(audioGroups)) {
  for (const [id, e] of Object.entries(entries)) {
    const p = path.join(ROOT, e.file);
    const label = bucket === 'alphabet' ? e.file : bucket + '/' + id;
    if (!existsSync(p)) { audioBad.push(label + ' (fichier absent)'); continue; }
    const buf = readFileSync(p);
    const sha = createHash('sha256').update(buf).digest('hex');
    if (sha !== e.sha256 || buf.length !== e.bytes) audioBad.push(label + ' (sha256/taille)');
    else audioOk++;
  }
}
check('Audio grammaire/conjugaison déclarés (14 + 172)',
  Object.keys(audio.grammar || {}).length === 14 && Object.keys(audio.conjugation || {}).length === 172 &&
  ['conj-ra7-inf', 'conj-rak-inf', 'conj-3and-inf'].every(id => !audio.conjugation?.[id] && !existsSync(path.join(ROOT, 'audio/conjugation', id + '.mp3'))) &&
  ['hder', 'kal', 'khedem', 'dir'].every(verb => audio.conjugation?.[`conj-${verb}-inf`] && existsSync(path.join(ROOT, 'audio/conjugation', `conj-${verb}-inf.mp3`))),
  `${Object.keys(audio.grammar || {}).length} grammaire, ${Object.keys(audio.conjugation || {}).length} conjugaison`);
check('Intégrité audio (sha256 + taille des fichiers)', audioBad.length === 0,
  audioBad.length ? audioBad.slice(0, 5).join(', ') + (audioBad.length > 5 ? ` … +${audioBad.length - 5}` : '')
    : `${audioOk} fichiers vérifiés (${Object.keys(vocabAudio).length} vocab + ${audio.alphabet.length} alphabet + ${Object.keys(audio.grammar || {}).length + Object.keys(audio.conjugation || {}).length} grammaire/conjugaison)`);
const requiredFutureAudioIds = ['hder', 'kal', 'khedem', 'ra7', 'dir'].flatMap(verb =>
  Array.from({ length: 8 }, (_, i) => `conj-${verb}-future-${i}`));
check('Audios futurs douk déclarés (40)',
  requiredFutureAudioIds.every(id => audio.conjugation?.[id] && existsSync(path.join(ROOT, 'audio/conjugation', id + '.mp3'))),
  `${requiredFutureAudioIds.length} identifiants vérifiés`);
const reworkedDuplicatePairs = [
  ['conj-kal-inf', 'conj-kal-past-3'],
  ['conj-khedem-past-0', 'conj-khedem-past-1'],
  ['conj-khedem-inf', 'conj-khedem-past-3'],
  ['conj-dir-past-0', 'conj-dir-past-1'],
  ['conj-rak-present-3', 'conj-rak-future-3'],
  ['conj-rak-present-5', 'conj-rak-future-5']
];
check('Audios retouchés : 6 doublons réutilisés',
  reworkedDuplicatePairs.every(([source, copy]) => audio.conjugation?.[source] && audio.conjugation?.[copy] &&
    audio.conjugation[source].sha256 === audio.conjugation[copy].sha256),
  `${reworkedDuplicatePairs.length} paires vérifiées`);
const migratedEtreAudioIds = ['past', 'present'].flatMap(tense =>
  Array.from({ length: 8 }, (_, i) => `conj-rak-${tense}-${i}`));
const reusedEtreAudioIds = Array.from({ length: 8 }, (_, i) => `conj-rak-future-${i}`);
const removedEtreAudioIds = ['conj-kane-inf', ...Array.from({ length: 8 }, (_, i) => `conj-kane-future-${i}`), 'conj-rak-inf'];
const reusedEtreAudioOk = reusedEtreAudioIds.every((id, i) =>
  audio.conjugation?.[id]?.sha256 === audio.conjugation?.[`conj-rak-present-${i}`]?.sha256);
check('Audios être : 16 présents, 8 futurs réutilisés et infinitif retiré',
  migratedEtreAudioIds.every(id => audio.conjugation?.[id] && existsSync(path.join(ROOT, 'audio/conjugation', id + '.mp3'))) &&
  reusedEtreAudioIds.every(id => audio.conjugation?.[id] && existsSync(path.join(ROOT, 'audio/conjugation', id + '.mp3'))) && reusedEtreAudioOk &&
  removedEtreAudioIds.every(id => !audio.conjugation?.[id] && !existsSync(path.join(ROOT, 'audio/conjugation', id + '.mp3'))),
  '16 audios passé/present présents, 8 futurs réutilisés, conj-rak-inf retiré');

/* ---------- 3. Rendu de l'application (jsdom, DOM simulé) ---------- */
let dom, root;
try {
  dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  const ctx = dom.getInternalVMContext();
  for (const f of ['vendor/preact.min.js', 'vendor/hooks.umd.js', 'app.js']) {
    vm.runInContext(readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  const ALPHABET_AUDIO = audio.alphabet.map(e => './' + e.file);
  const AUDIO = Object.fromEntries(Object.entries(vocabAudio).map(([id, e]) => [id, './' + e.file]));
  const GRAMMAR_AUDIO = Object.fromEntries(Object.entries(audio.grammar || {}).map(([id, e]) => [id, './' + e.file]));
  const CONJ_AUDIO = Object.fromEntries(Object.entries(audio.conjugation || {}).map(([id, e]) => [id, './' + e.file]));
  dom.window.startDarija({ VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, AUDIO, ALPHABET_AUDIO, GRAMMAR_AUDIO, CONJ_AUDIO });
  await tick();
  root = dom.window.document.getElementById('root');
  check('Démarrage startDarija + rendu initial (onglet Leçons)', root.textContent.trim().length > 100,
    `${root.textContent.trim().length} caractères rendus`);
} catch (e) {
  check('Démarrage startDarija + rendu initial', false, e.message);
  finish();
}

function clickButton(label) {
  const btn = [...root.querySelectorAll('button')].find(b => b.textContent.trim() === label);
  if (!btn) throw new Error('Bouton introuvable : ' + label);
  btn.click();
}
function selectVerb(index) {
  const sel = root.querySelector('#verb-select');
  if (!sel) throw new Error('Select #verb-select introuvable');
  sel.value = String(index);
  sel.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}
const text = () => root.textContent;

try {
  /* --- Onglet Grammaire --- */
  clickButton('Grammaire'); await tick();
  let t = text();
  check('Grammaire : exemple « Wassmek? » rendu en واش سميتك؟', t.includes('واش سميتك؟'));
  const gramBtns = root.querySelectorAll('[data-audio-id^="gram-"]');
  check('Grammaire : 14 boutons audio rendus (un par exemple)', gramBtns.length === 14, gramBtns.length + ' boutons');
  check('Grammaire : ancienne graphie واسمك؟ absente', !t.includes('واسمك؟'));
  check('Grammaire : négation ما نفهمش rendue', t.includes('ما نفهمش'));
  check('Grammaire : action en cours راني نخدم rendue', t.includes('راني نخدم'));
  check('Grammaire : avoir عندي واحد توموبيل جديد rendu', t.includes('عندي واحد توموبيل جديد'));
  check('Grammaire : possession داري/دارك/دارها rendues',
    t.includes('داري') && t.includes('دارك') && t.includes('دارها'));
  check('Grammaire : genre مليح / مليحة rendu', t.includes('مليح / مليحة') || (t.includes('مليح') && t.includes('مليحة')));

  // Exercices de grammaire : ouverture, correction et navigation
  clickButton('Exercices'); await tick();
  const grammarExercise = root.querySelector('[data-topic-exercises="grammar"]');
  const grammarOptions = root.querySelectorAll('[data-exercise-option]');
  check('Grammaire : quiz ouvert avec 3 choix', grammarExercise && grammarOptions.length === 3 && grammarExercise.getAttribute('data-exercise-step') === '1');
  grammarOptions[0].click(); await tick();
  const grammarFeedback = root.querySelector('[data-exercise-feedback]');
  clickButton('Continuer'); await tick();
  check('Grammaire : réponse corrigée et question suivante',
    grammarFeedback && grammarFeedback.textContent.includes('Bonne réponse !') && root.querySelector('[data-exercise-step]').getAttribute('data-exercise-step') === '2');
  root.querySelector('button[aria-label="Fermer les exercices"]').click(); await tick();

  /* --- Onglet Conjugaison --- */
  clickButton('Conjugaison'); await tick();
  t = text();
  const pressed = [...root.querySelectorAll('button')].find(b => b.textContent.trim() === 'Présent');
  check('Conjugaison : tense par défaut = « Présent » (aria-pressed)', pressed && pressed.getAttribute('aria-pressed') === 'true');
  check('Conjugaison : section « Formes au féminin » absente', !text().includes('Formes au féminin'));
  const conjIds = [...root.querySelectorAll('[data-audio-id^="conj-"]')].map(b => b.getAttribute('data-audio-id'));
  check('Conjugaison : bouton infinitif + 8 boutons de formes rendus',
    conjIds.length === 9 && conjIds.includes('conj-hder-inf') && conjIds.includes('conj-hder-present-0') && conjIds.includes('conj-hder-present-7'),
    conjIds.length + ' boutons');

  // Passé du verbe par défaut « parler » (index 0)
  clickButton('Passé'); await tick();
  t = text();
  check('Conjugaison : passé de « parler » affiché (هَدَرْتْ)', t.includes('هَدَرْتْ'));

  // Présent de « parler » : convention « nahder » (voyelle du préfixe)
  clickButton('Présent'); await tick();
  t = text();
  check('Parler (présent) : nahder / tahder / yahder rendus',
    t.includes('nahder') && t.includes('tahder') && t.includes('yahder'));
  check('Parler (présent) : nahderu / tahderi / yahderu rendus',
    t.includes('nahderu') && t.includes('tahderi') && t.includes('yahderu'));
  check('Parler (présent) : anciennes formes nhder/thder/yhder absentes',
    !t.includes('nhder') && !t.includes('thder') && !t.includes('yhder'));

  // Futur de « parler » : auxiliaire douk + présent
  clickButton('Futur'); await tick();
  t = text();
  check('Parler (futur) : « douk nahder » affiché', t.includes('douk nahder'));

  // Retour au passé pour la suite (verbe « aller »)
  clickButton('Passé'); await tick();

  // Verbe « aller » (index 3) — passé (tense toujours « Passé »)
  selectVerb(3); await tick();
  t = text();
  check('Aller (passé) : infinitif راح affiché', t.includes('راح'));
  check('Aller (passé) : رَحْتْ rendu', t.includes('رَحْتْ'));
  check('Aller (passé) : رَحْتِي / رَحْنَا / رَحْتُوا rendus',
    t.includes('رَحْتِي') && t.includes('رَحْنَا') && t.includes('رَحْتُوا'));
  check('Aller (passé) : رَاحْ / رَاحَتْ / رَاحُوا rendus',
    t.includes('رَاحْ') && t.includes('رَاحَتْ') && t.includes('رَاحُوا'));
  check('Aller (passé) : ancienne graphie رُحْت absente', !t.includes('رُحْت'));

  // Verbe « aller » — présent
  clickButton('Présent'); await tick();
  t = text();
  check('Aller (présent) : نَرُوحْ / تَرُوحْ / يَرُوحْ rendus',
    t.includes('نَرُوحْ') && t.includes('تَرُوحْ') && t.includes('يَرُوحْ') && !root.querySelector('[data-audio-id="conj-ra7-inf"]'));

  // Verbe « aller » — futur (auxiliaire douk)
  clickButton('Futur'); await tick();
  t = text();
  check('Aller (futur) : دوك devant le verbe (ex. دوك نَرُوحْ)', t.includes('دوك نَرُوحْ'));
  check('Aller (futur) : translittération « douk nro7 » affichée', t.includes('douk nro7'));
  check('Aller (futur) : ancienne graphie رَايح absente', !t.includes('رَايح'));

  // Verbe « avoir » (index 6) — futur puis passé
  selectVerb(6); await tick();
  t = text();
  check('Avoir (futur) : يَكُونْ عِنْدُو rendu', t.includes('يَكُونْ عِنْدُو'));
  check('Avoir (futur) : ancienne graphie عِنْدُوهْ absente', !t.includes('عِنْدُوهْ'));
  clickButton('Passé'); await tick();
  t = text();
  check('Avoir (passé) : كَانَ عِنْدُو rendu', t.includes('كَانَ عِنْدُو'));
  clickButton('Présent'); await tick();
  t = text();
  check('Avoir (présent) : عِنْدِي / عِنْدُو / عِنْدَهَا rendus',
    t.includes('عِنْدِي') && t.includes('عِنْدُو') && t.includes('عِنْدَهَا') && !root.querySelector('[data-audio-id="conj-3and-inf"]'));

  // Verbe « être » (index 5) — présent (rani…)
  selectVerb(5); await tick();
  t = text();
  check('Être (présent) : en-tête rak / راك et رَانِي / رَاكْ / رَاهُمْ rendus',
    t.includes('rak') && t.includes('راك') && t.includes('رَانِي') && t.includes('رَاكْ') && t.includes('رَاهُمْ') && !root.querySelector('[data-audio-id="conj-rak-inf"]'));
  clickButton('Futur'); await tick();
  t = text();
  check('Être (futur) : mêmes formes inaccomplies que le présent',
    t.includes('رَانِي') && t.includes('رَاكْ') && t.includes('رَاهُمْ') && !t.includes('نَكُونْ'));

  // Exercices de conjugaison : ouverture, correction et navigation
  clickButton('Exercices'); await tick();
  const conjugationExercise = root.querySelector('[data-topic-exercises="conjugation"]');
  const conjugationOptions = root.querySelectorAll('[data-exercise-option]');
  check('Conjugaison : quiz ouvert avec 3 choix', conjugationExercise && conjugationOptions.length === 3 && conjugationExercise.getAttribute('data-exercise-step') === '1');
  conjugationOptions[0].click(); await tick();
  const conjugationFeedback = root.querySelector('[data-exercise-feedback]');
  clickButton('Continuer'); await tick();
  check('Conjugaison : réponse corrigée et question suivante',
    conjugationFeedback && conjugationFeedback.textContent.includes('Bonne réponse !') && root.querySelector('[data-exercise-step]').getAttribute('data-exercise-step') === '2');
  root.querySelector('button[aria-label="Fermer les exercices"]').click(); await tick();

  /* --- Onglet Alphabet (préservation : repli ex/la/fr pour la lettre ظ) --- */
  clickButton('Alphabet'); await tick();
  t = text();
  const letters = root.querySelectorAll('[data-letter]');
  check('Alphabet : 28 lettres rendues', letters.length === 28, `${letters.length} lettres`);
  check('Alphabet : lettre ظ (dha) et son exemple ظلم rendus (repli sans champ v)',
    t.includes('ظ') && t.includes('ظلم'));

  /* --- Navigateur d'unités : boutons audio conditionnels (pilote audios Anki) --- */
  clickButton('Leçons'); await tick();
  // Le 1er bouton « 👁 » ouvre la liste de la 1re unité (UNIT_ORDER[0] = Salutations & politesse)
  const unitBtn = [...root.querySelectorAll('button')].find(b => b.textContent.trim() === '👁');
  if (!unitBtn) throw new Error('Bouton « 👁 » de la 1re unité introuvable');
  unitBtn.click(); await tick();
  const audioBtns = [...root.querySelectorAll('button[title="Écouter"]')];
  const expectedWithAudio = VOCAB.filter(v => v.th === UNIT_ORDER[0] && vocabAudio[v.i]).length;
  check('UnitBrowser : boutons 🔊 uniquement sur les fiches avec audio',
    expectedWithAudio > 0 && audioBtns.length === expectedWithAudio,
    `${audioBtns.length} boutons pour ${expectedWithAudio} fiches avec audio dans l\'unité`);
} catch (e) {
  check('Parcours des onglets Grammaire/Conjugaison', false, e.message);
}

finish();

function finish() {
  const failed = results.filter(r => !r.ok);
  const report = {
    date: new Date().toISOString(),
    node: process.version,
    environnement: 'Node + jsdom (DOM simulé) — PAS un test sur navigateur ou appareil réel',
    total: results.length,
    reussis: results.length - failed.length,
    echoues: failed.length,
    resultats: results
  };
  const out = path.join(HERE, 'RAPPORT-APP.json');
  writeFileSync(out, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(`\n${report.reussis}/${report.total} contrôles réussis, ${failed.length} échec(s). Rapport : ${out}`);
  process.exit(failed.length ? 1 : 0);
}
