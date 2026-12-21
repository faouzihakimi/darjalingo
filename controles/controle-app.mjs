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
check('Structures de base (tableaux + audio.vocab/alphabet)',
  Array.isArray(VOCAB) && Array.isArray(SENTENCES) && Array.isArray(UNIT_ORDER) &&
  Array.isArray(ALPHABET) && audio && audio.vocab && Array.isArray(audio.alphabet));
check('Identifiants de fiches uniques',
  new Set(VOCAB.map(v => v && v.i)).size === VOCAB.length,
  `${VOCAB.length} fiches`);
const audioEntries = [...Object.values(audio.vocab), ...audio.alphabet, ...Object.values(audio.grammar || {}), ...Object.values(audio.conjugation || {})];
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
const missingAudio = VOCAB.filter(v => !audio.vocab[v.i]);
check('Chaque fiche vocab a une entrée audio', missingAudio.length === 0,
  missingAudio.length ? missingAudio.slice(0, 5).map(v => v.i).join(', ') : `${vocabIds.size} fiches couvertes`);

// Convention « nahder » : voyelle du préfixe, sans trait d'union (verbe parler)
const laFields = [...VOCAB.map(v => v.la || ''), ...SENTENCES.map(s => s.d || '')];
check('Fiches : aucune forme « h-der » (trait d\'union) restante',
  !laFields.some(t => t.includes('h-der')));
check('Fiches : formes « tahder » / « nahdersh » / « ahder » présentes',
  laFields.some(t => t.includes('tahder il-ingleezeeya?')) &&
  laFields.some(t => t.includes('nahdersh')) &&
  laFields.some(t => t.includes('ahder bla3qel')));

// Intégrité des fichiers audio (sha256 + taille)
let audioOk = 0; const audioBad = [];
for (const [id, e] of Object.entries(audio.vocab)) {
  const p = path.join(ROOT, e.file);
  if (!existsSync(p)) { audioBad.push(id + ' (fichier absent)'); continue; }
  const buf = readFileSync(p);
  const sha = createHash('sha256').update(buf).digest('hex');
  if (sha !== e.sha256 || buf.length !== e.bytes) audioBad.push(id + ' (sha256/taille)');
  else audioOk++;
}
let alphaOk = 0;
for (const e of audio.alphabet) {
  const p = path.join(ROOT, e.file);
  if (!existsSync(p)) { audioBad.push(e.file + ' (fichier absent)'); continue; }
  const buf = readFileSync(p);
  const sha = createHash('sha256').update(buf).digest('hex');
  if (sha !== e.sha256 || buf.length !== e.bytes) audioBad.push(e.file + ' (sha256/taille)');
  else alphaOk++;
}
let extraOk = 0;
for (const bucket of ['grammar', 'conjugation']) {
  for (const [id, e] of Object.entries(audio[bucket] || {})) {
    const p = path.join(ROOT, e.file);
    if (!existsSync(p)) { audioBad.push(bucket + '/' + id + ' (fichier absent)'); continue; }
    const buf = readFileSync(p);
    const sha = createHash('sha256').update(buf).digest('hex');
    if (sha !== e.sha256 || buf.length !== e.bytes) audioBad.push(bucket + '/' + id + ' (sha256/taille)');
    else extraOk++;
  }
}
check('Audio grammaire/conjugaison déclarés (14 + 175)',
  Object.keys(audio.grammar || {}).length === 14 && Object.keys(audio.conjugation || {}).length === 175,
  `${Object.keys(audio.grammar || {}).length} grammaire, ${Object.keys(audio.conjugation || {}).length} conjugaison`);
check('Intégrité audio (sha256 + taille des fichiers)', audioBad.length === 0,
  audioBad.length ? audioBad.slice(0, 5).join(', ') + (audioBad.length > 5 ? ` … +${audioBad.length - 5}` : '')
    : `${audioOk} mp3 vocab + ${alphaOk} opus alphabet + ${extraOk} mp3 grammaire/conjugaison vérifiés`);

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
  const AUDIO = Object.fromEntries(Object.entries(audio.vocab).map(([id, e]) => [id, './' + e.file]));
  const ALPHABET_AUDIO = audio.alphabet.map(e => './' + e.file);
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

  // Futur de « parler » : auxiliaire ra7 + présent
  clickButton('Futur'); await tick();
  t = text();
  check('Parler (futur) : « ra7 nahder » affiché', t.includes('ra7 nahder'));

  // Retour au passé pour la suite (verbe « aller »)
  clickButton('Passé'); await tick();

  // Verbe « aller » (index 3) — passé (tense toujours « Passé »)
  selectVerb(3); await tick();
  t = text();
  check('Aller (passé) : infinitif راح affiché', t.includes('راح'));
  check('Aller (passé) : boutons audio conj-ra7-past-* rendus',
    !!root.querySelector('[data-audio-id="conj-ra7-past-0"]') && !!root.querySelector('[data-audio-id="conj-ra7-past-7"]'));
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
    t.includes('نَرُوحْ') && t.includes('تَرُوحْ') && t.includes('يَرُوحْ'));

  // Verbe « aller » — futur (auxiliaire ra7)
  clickButton('Futur'); await tick();
  t = text();
  check('Aller (futur) : رَاحْ devant le verbe (ex. رَاحْ نَرُوحْ)', t.includes('رَاحْ نَرُوحْ'));
  check('Aller (futur) : translittération « ra7 nro7 » affichée', t.includes('ra7 nro7'));
  check('Aller (futur) : ancienne graphie رَايح absente', !t.includes('رَايح'));
  check('Aller (futur) : bouton audio conj-ra7-future-0 rendu (رَاحْ + présent)',
    !!root.querySelector('[data-audio-id="conj-ra7-future-0"]'));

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
    t.includes('عِنْدِي') && t.includes('عِنْدُو') && t.includes('عِنْدَهَا'));

  // Verbe « être » (index 5) — présent (rani…)
  selectVerb(5); await tick();
  t = text();
  check('Être (présent) : رَانِي / رَاكْ / رَاهُمْ rendus',
    t.includes('رَانِي') && t.includes('رَاكْ') && t.includes('رَاهُمْ'));

  /* --- Onglet Alphabet (préservation : repli ex/la/fr pour la lettre ظ) --- */
  clickButton('Alphabet'); await tick();
  t = text();
  const letters = root.querySelectorAll('[data-letter]');
  check('Alphabet : 28 lettres rendues', letters.length === 28, `${letters.length} lettres`);
  check('Alphabet : lettre ظ (dha) et son exemple ظلم rendus (repli sans champ v)',
    t.includes('ظ') && t.includes('ظلم'));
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
