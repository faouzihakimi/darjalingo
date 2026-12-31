#!/usr/bin/env node
/*
 * Contrôle qualité darjalingo — Node + jsdom.
 * DOM SIMULÉ (jsdom) : ce ne sont PAS des tests sur navigateur ou appareil réel.
 *
 * Usage : node controles/controle-app.mjs
 * Dépendance : jsdom, résolu depuis $DARIJA_DEPS_DIR (défaut : ~/.local/darjalingo-test-deps).
 */
import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from 'node:fs';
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
let VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, audio, grammarTest, conjugationTest;
try {
  VOCAB = read('vocab'); SENTENCES = read('sentences'); UNIT_ORDER = read('unit-order');
  ALPHABET = read('alphabet'); audio = read('audio');
  grammarTest = read('grammar-test'); conjugationTest = read('conjugation-test');
  check('Lecture des 7 fichiers JSON', true);
} catch (e) {
  check('Lecture des 7 fichiers JSON', false, e.message);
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
const grammarOmnivoice = audio.grammarOmnivoice || {};
const conjugationOmnivoice = audio.conjugationOmnivoice || {};
const audioEntries = [
  ...Object.values(vocabAudio), ...audio.alphabet,
  ...Object.values(audio.grammar || {}), ...Object.values(audio.conjugation || {}),
  ...Object.values(grammarOmnivoice), ...Object.values(conjugationOmnivoice)
];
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
const arwa7Card = VOCAB.find(v => v.i === 'b1-131');
const arwa7iCard = VOCAB.find(v => v.i === 'b1-131b');
check('Leçon Verbes & actions : arwa7/أرواح « viens » ajouté sans renuméroter les fiches',
  VOCAB.length === 666 && arwa7Card?.fr === 'viens (impératif, masculin) (variante 1)' && arwa7Card?.ar === 'أرواح' &&
  arwa7Card?.la === 'arwa7' && arwa7Card?.th === 'Verbes & actions' && arwa7Card?.ls === 97 &&
  arwa7Card?.ex?.[0] === 'arwa7 wella nro7.' && arwa7Card?.ex?.[1] === 'Viens, sinon je pars.' &&
  VOCAB.find(v => v.i === 'alg-0159')?.ls === 96 && VOCAB.find(v => v.i === 'alg-0152')?.ls === 98 &&
  VOCAB.filter(v => v.ls === 97).length === 2 && VOCAB.filter(v => Math.floor(v.ls / 6) === 16).length === 8 &&
  VOCAB.filter(v => v.th === 'Verbes & actions' && Math.floor(v.ls / 6) === 16).length === 8);
check('Leçon Verbes & actions : variante féminine arwa7i/أرواحي (Glosbe, Said Tadjer)',
  arwa7iCard?.fr === 'viens (impératif, féminin) (variante 2)' && arwa7iCard?.ar === 'أرواحي' &&
  arwa7iCard?.la === 'arwa7i' && arwa7iCard?.th === 'Verbes & actions' && arwa7iCard?.ls === 97 &&
  arwa7iCard?.ex?.[0] === 'arwa7i wella nro7.');
const expectedMangerLessons = {
  'alg-0154': ['nakoul', 'ناكل'],
  'alg-0155': ['takoul / takouli', 'تاكل / تاكلي'],
  'alg-0156': ['takoul', 'تاكل'],
  'alg-0157': ['nakoulou', 'ناكلوا'],
  'alg-0158': ['takoulou', 'تاكلوا'],
  'alg-0159': ['yakoulou', 'ياكلوا']
};
const lessonsText = JSON.stringify([VOCAB, SENTENCES]);
check('Leçons manger : présent nakoul/ناكل corrigé, anciennes translittérations absentes et passé préservé',
  Object.entries(expectedMangerLessons).every(([id, [latin, arabic]]) => {
    const item = VOCAB.find(v => v.i === id);
    return item && item.la === latin && item.ar === arabic;
  }) &&
  VOCAB.find(v => v.i === 'alg-0102').ex[0].includes('nakoulou') &&
  VOCAB.find(v => v.i === 'dar-0148').ex[0].includes('nakoulou') &&
  SENTENCES.some(s => s.d === 'yakoul t3am koullioum.' && s.ar === 'ياكل طعام كسكسو.') &&
  SENTENCES.some(s => s.d === 'klit t3am koullioum.') &&
  !/\b(nkoul|tkoul|tkouli|ykoul|nkoulou|tkoulou|ykoulou|neklu)\b/.test(lessonsText));

// Intégrité des fichiers audio (sha256 + taille) — tous les groupes
let audioOk = 0; const audioBad = [];
const audioGroups = { vocab: vocabAudio, alphabet: audio.alphabet, grammar: audio.grammar || {}, conjugation: audio.conjugation || {}, grammarOmnivoice, conjugationOmnivoice };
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
    : `${audioOk} fichiers vérifiés (${Object.keys(vocabAudio).length} vocab + ${audio.alphabet.length} alphabet + ${Object.keys(audio.grammar || {}).length + Object.keys(audio.conjugation || {}).length} MP3 develop + ${Object.keys(grammarOmnivoice).length + Object.keys(conjugationOmnivoice).length} WAV OmniVoice)`);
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

const addedVerbItems = conjugationTest.items.filter(item => item.verb === 'n9oul' || item.verb === 'nji');
const mangerCorrectionItems = conjugationTest.items.filter(item => item.verb === 'nakoul' && item.tense !== 'past');
const pendingOmnivoiceItems = [...addedVerbItems, ...mangerCorrectionItems];
const validatedOmnivoiceItems = [...grammarTest.items, ...conjugationTest.items].filter(item => !pendingOmnivoiceItems.includes(item));
check('Audios OmniVoice déclarés (14 + 189) : 149 validés et 54 à écouter',
  Object.keys(grammarOmnivoice).length === 14 && Object.keys(conjugationOmnivoice).length === 189 &&
  conjugationTest.cellCount === 216 && conjugationTest.uniqueCount === 189 &&
  [...grammarTest.items, ...conjugationTest.items].every(item => item.textStatus === 'valid') &&
  grammarTest.items.every(item => grammarOmnivoice[item.id]) && conjugationTest.items.every(item => conjugationOmnivoice[item.id]) &&
  addedVerbItems.length === 40 && addedVerbItems.every(item => item.validationStatus === 'pending') &&
  mangerCorrectionItems.length === 14 && mangerCorrectionItems.every(item => item.validationStatus === 'pending') &&
  validatedOmnivoiceItems.length === 149 && validatedOmnivoiceItems.every(item => item.validationStatus === 'valid') &&
  [grammarTest, conjugationTest].every(manifest => manifest.voicePolicy?.balanceScope === 'global' && Math.abs(manifest.voicePolicy.counts.male - manifest.voicePolicy.counts.female) <= 1),
  `${Object.keys(grammarOmnivoice).length} grammaire, ${Object.keys(conjugationOmnivoice).length} conjugaison`);
const designItems = [...grammarTest.items, ...conjugationTest.items].filter(item => item.voiceMode === 'design');
check('Voix OmniVoice : 54 régénérations design avec 27 voix male et 27 female',
  designItems.length === 54 && designItems.every(item => pendingOmnivoiceItems.includes(item)) &&
  designItems.filter(item => item.voiceGender === 'male').length === 27 &&
  designItems.filter(item => item.voiceGender === 'female').length === 27 &&
  conjugationTest.voicePolicy.counts.male === 27 && conjugationTest.voicePolicy.counts.female === 27);
check('Correction manger : 14 régénérations design avec 7 voix male et 7 female',
  mangerCorrectionItems.every(item => item.voiceMode === 'design') &&
  mangerCorrectionItems.filter(item => item.voiceGender === 'male').length === 7 &&
  mangerCorrectionItems.filter(item => item.voiceGender === 'female').length === 7);
check('Ajout dire et venir : 40 voix design alternées, 20 male et 20 female',
  addedVerbItems.every(item => item.voiceMode === 'design') &&
  addedVerbItems.filter(item => item.voiceGender === 'male').length === 20 &&
  addedVerbItems.filter(item => item.voiceGender === 'female').length === 20 &&
  addedVerbItems.every((item, index) => item.voiceGender === (index % 2 === 0 ? 'male' : 'female')));
const declaredAudioFiles = new Set(audioEntries.map(entry => entry.file));
const actualAudioFiles = [];
function walkAudio(directory, relative = '') {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const child = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walkAudio(path.join(directory, entry.name), child);
    else actualAudioFiles.push(`audio/${child}`);
  }
}
walkAudio(path.join(ROOT, 'audio'));
check('Tous les fichiers audio présents sont déclarés, sans collision de chemin',
  actualAudioFiles.length === declaredAudioFiles.size && actualAudioFiles.every(file => declaredAudioFiles.has(file)) && declaredAudioFiles.size === audioEntries.length,
  `${actualAudioFiles.length} fichiers présents, ${declaredAudioFiles.size} chemins déclarés`);

/* ---------- 3. Rendu de l'application (jsdom, DOM simulé) ---------- */
let dom, root;
const played = [];
const sentNotifications = [];
let windowFocused = false;
try {
  dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  const ctx = dom.getInternalVMContext();
  dom.window.Audio = class {
    constructor(src) { this.src = src; this.currentTime = 0; }
    play() { played.push(this.src); return Promise.resolve(); }
  };
  dom.window.Notification = class {
    static permission = 'default';
    static async requestPermission() { this.permission = 'granted'; return this.permission; }
    constructor(title, options) {
      this.title = title;
      this.options = options;
      this.closed = false;
      sentNotifications.push(this);
    }
    close() { this.closed = true; }
  };
  dom.window.focus = () => { windowFocused = true; };
  for (const f of ['vendor/preact.min.js', 'vendor/hooks.umd.js', 'app.js']) {
    vm.runInContext(readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  const ALPHABET_AUDIO = audio.alphabet.map(e => './' + e.file);
  const AUDIO = Object.fromEntries(Object.entries(vocabAudio).map(([id, e]) => [id, './' + e.file]));
  const GRAMMAR_AUDIO = Object.fromEntries(Object.entries(audio.grammar || {}).map(([id, e]) => [id, './' + e.file]));
  const CONJ_AUDIO = Object.fromEntries(Object.entries(audio.conjugation || {}).map(([id, e]) => [id, './' + e.file]));
  const GRAMMAR_OMNIVOICE_AUDIO = Object.fromEntries(grammarTest.items.map(item => [item.display, {
    src: './' + grammarOmnivoice[item.id].file, tts: item.tts, validated: item.validationStatus === 'valid'
  }]));
  const CONJUGATION_OMNIVOICE_AUDIO = Object.fromEntries(conjugationTest.items.map(item => {
    const entry = conjugationOmnivoice[item.id];
    return [item.display, { src: entry ? './' + entry.file : null, tts: item.tts, validated: item.validationStatus === 'valid' }];
  }));
  dom.window.startDarija({ VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, AUDIO, ALPHABET_AUDIO, GRAMMAR_AUDIO, CONJ_AUDIO, GRAMMAR_OMNIVOICE_AUDIO, CONJUGATION_OMNIVOICE_AUDIO });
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
  clickButton('Grammaire'); await tick();
  let t = text();
  const grammarButtons = [...root.querySelectorAll('[data-grammar-audio]')];
  check('Grammaire OmniVoice : 14 boutons et transcriptions arabes rendus',
    grammarButtons.length === 14 && new Set(grammarButtons.map(button => button.dataset.grammarAudio)).size === 14 && grammarTest.items.every(item => t.includes(item.tts)),
    `${grammarButtons.length} boutons`);
  check('Grammaire OmniVoice : page de test liée', !!root.querySelector('a[href="./grammar-test.html"]'));
  grammarButtons[0].click(); await tick();
  check('Grammaire OmniVoice : le bouton lit le WAV déclaré',
    played.includes('./' + grammarOmnivoice[grammarTest.items[0].id].file), played.at(-1) || 'aucune lecture');
  clickButton('Exercices version develop'); await tick();
  let exercise = root.querySelector('[data-topic-exercises="grammar"]');
  check('Exercices develop Grammaire : quiz ouvert avec 3 choix',
    exercise && root.querySelectorAll('[data-exercise-option]').length === 3 && exercise.getAttribute('data-exercise-step') === '1');
  async function advanceExercise() {
    root.querySelector('[data-exercise-option]').click(); await tick();
    clickButton('Continuer'); await tick();
  }
  for (let index = 0; index < 4; index += 1) await advanceExercise();
  check('Exercices develop Grammaire : contenu develop distinct préservé',
    root.querySelector('[data-exercise-step]')?.getAttribute('data-exercise-step') === '5' && text().includes('عندي واحد توموبيل جديد'));
  root.querySelector('button[aria-label="Fermer les exercices"]').click(); await tick();

  clickButton('Conjugaison'); await tick();
  t = text();
  check('Conjugaison OmniVoice : présent nhder/thder/yahder et formes féminines',
    t.includes('nhder') && t.includes('thder') && t.includes('yhder') && t.includes('Formes au féminin') && !t.includes('nahder'));
  check('Conjugaison OmniVoice : 11 boutons validés et 11 transcriptions dans le contexte initial',
    root.querySelectorAll('[data-conjugation-audio][data-validation-status="valid"]').length === 11 &&
    [...root.querySelectorAll('[data-conjugation-arabic]')].every(span => span.textContent.trim().length > 0));
  root.querySelector('[data-conjugation-audio]').click(); await tick();
  check('Conjugaison OmniVoice : le bouton lit le WAV déclaré',
    played.includes('./' + conjugationOmnivoice['hder-present-nhder'].file), played.at(-1) || 'aucune lecture');
  clickButton('Futur'); await tick();
  t = text();
  check('Conjugaison OmniVoice : futur douk et variantes arabes documentées',
    t.includes('douk nhder') && t.includes('râyeh (رايح)') && t.includes('ghadi (غادي)') && t.includes('ra7 (رح)'));
  const seenForms = new Set();
  const arabicForms = new Map();
  const futureForms = [];
  const statusByForm = new Map();
  for (let verbIndex = 0; verbIndex < 9; verbIndex += 1) {
    selectVerb(verbIndex); await tick();
    for (const tense of ['Passé', 'Présent', 'Futur']) {
      clickButton(tense); await tick();
      const buttons = [...root.querySelectorAll('[data-conjugation-audio]')];
      buttons.forEach(button => {
        seenForms.add(button.dataset.conjugationAudio);
        statusByForm.set(button.dataset.conjugationAudio, button.dataset.validationStatus);
        if (tense === 'Futur') futureForms.push(button.dataset.conjugationAudio);
      });
      root.querySelectorAll('[data-conjugation-arabic]').forEach(span => arabicForms.set(span.dataset.conjugationArabic, span.textContent));
    }
  }
  check('Conjugaison OmniVoice : 189 formes uniques sur les 27 contextes, statuts conformes',
    seenForms.size === 189 && conjugationTest.items.every(item => seenForms.has(item.display) && statusByForm.get(item.display) === item.validationStatus), `${seenForms.size} formes`);
  check('Conjugaison OmniVoice : 189 transcriptions arabes correspondant aux manifestes',
    arabicForms.size === 189 && conjugationTest.items.every(item => arabicForms.get(item.display) === item.tts), `${arabicForms.size} transcriptions`);
  check('Conjugaison OmniVoice : tous les futurs des 9 verbes utilisent douk',
    futureForms.length > 0 && futureForms.every(form => form.startsWith('douk ')), `${futureForms.length} boutons de futur`);
  const expectedAddedVerbs = [
    {
      index: 7, name: 'Dire', inf: 'n9oul', arabic: 'نقول',
      past: [['9olt', 'قلت'], ['9olt', 'قلت'], ['9olti', 'قلتي'], ['9al', 'قال'], ['9alet', 'قالت'], ['9olna', 'قلنا'], ['9oltou', 'قلتو'], ['9alou', 'قالو']],
      present: [['n9oul', 'نقول'], ['t9oul', 'تقول'], ['t9ouli', 'تقولي'], ['y9oul', 'يقول'], ['t9oul', 'تقول'], ['n9oulou', 'نقولو'], ['t9oulou', 'تقولو'], ['y9oulou', 'يقولو']]
    },
    {
      index: 8, name: 'Venir', inf: 'nji', arabic: 'نجي',
      past: [['jit', 'جيت'], ['jit', 'جيت'], ['jiti', 'جيتي'], ['ja', 'جا'], ['jat', 'جات'], ['jina', 'جينا'], ['jitou', 'جيتو'], ['jaou', 'جاو']],
      present: [['nji', 'نجي'], ['tji', 'تجي'], ['tji', 'تجي'], ['yji', 'يجي'], ['tji', 'تجي'], ['njiw', 'نجيو'], ['tjiw', 'تجيو'], ['yjiw', 'يجيوا']]
    }
  ];
  for (const verb of expectedAddedVerbs) {
    selectVerb(verb.index); await tick();
    for (const tense of ['Passé', 'Présent', 'Futur']) {
      clickButton(tense); await tick();
      const tenseKey = tense === 'Passé' ? 'past' : tense === 'Présent' ? 'present' : 'future';
      const source = tenseKey === 'future' ? verb.present : verb[tenseKey];
      const expected = source.map(([latin, arabic]) => tenseKey === 'future' ? [`douk ${latin}`, `دوك ${arabic}`] : [latin, arabic]);
      const allButtons = [...root.querySelectorAll('[data-conjugation-audio]')];
      const buttons = allButtons.slice(0, 8);
      const arabicSpans = [...root.querySelectorAll('[data-conjugation-arabic]')].slice(0, 8);
      t = text();
      check(`${verb.name} OmniVoice : ${tense}, tableau validé et audios à écouter`,
        t.includes(verb.inf) && t.includes(verb.arabic) && allButtons.length === 11 &&
        allButtons.every(button => button.dataset.validationStatus === 'pending') &&
        expected.every(([latin, arabic], index) => buttons[index]?.dataset.conjugationAudio === latin && arabicSpans[index]?.textContent === arabic));
    }
  }
  selectVerb(7); await tick(); clickButton('Présent'); await tick();
  root.querySelector('[data-conjugation-audio="n9oul"]').click(); await tick();
  check('Dire OmniVoice : n9oul lit le nouveau WAV déclaré',
    played.includes('./' + conjugationOmnivoice['n9oul-present-n9oul'].file), played.at(-1) || 'aucune lecture');
  selectVerb(8); await tick(); clickButton('Futur'); await tick();
  root.querySelector('[data-conjugation-audio="douk nji"]').click(); await tick();
  check('Venir OmniVoice : douk nji lit le nouveau WAV déclaré',
    played.includes('./' + conjugationOmnivoice['nji-future-douk-nji'].file), played.at(-1) || 'aucune lecture');
  selectVerb(1); await tick();
  clickButton('Présent'); await tick();
  t = text();
  let mangerButtons = [...root.querySelectorAll('[data-conjugation-audio]')];
  check('Manger OmniVoice : infinitif nakoul/ناكل et présent takoul/yakoul, boutons à réécouter',
    t.includes('nakoul') && t.includes('ناكل') && t.includes('takoul') && t.includes('yakoul') && !t.includes('nkoul') &&
    mangerButtons.length === 11 && mangerButtons.every(button => button.dataset.validationStatus === 'pending'));
  root.querySelector('[data-conjugation-audio="nakoul"]').click(); await tick();
  check('Manger OmniVoice : nakoul lit le WAV régénéré au bon identifiant stable',
    played.includes('./' + conjugationOmnivoice['kal-present-nkoul'].file), played.at(-1) || 'aucune lecture');
  clickButton('Futur'); await tick();
  t = text();
  mangerButtons = [...root.querySelectorAll('[data-conjugation-audio]')];
  check('Manger OmniVoice : futur douk nakoul/دوك ناكل, boutons à réécouter',
    t.includes('douk nakoul') && t.includes('دوك ناكل') && mangerButtons.every(button => button.dataset.validationStatus === 'pending'));
  clickButton('Passé'); await tick();
  t = text();
  mangerButtons = [...root.querySelectorAll('[data-conjugation-audio]')];
  check('Manger OmniVoice : passé klit/kal inchangé et toujours validé',
    t.includes('klit') && t.includes('kal') && mangerButtons.every(button => button.dataset.validationStatus === 'valid'));
  clickButton('Exercices version develop'); await tick();
  exercise = root.querySelector('[data-topic-exercises="conjugation"]');
  check('Exercices develop Conjugaison : quiz ouvert avec 3 choix',
    exercise && root.querySelectorAll('[data-exercise-option]').length === 3 && exercise.getAttribute('data-exercise-step') === '1');
  for (let index = 0; index < 15; index += 1) await advanceExercise();
  t = text();
  check('Exercices develop Conjugaison : être utilise rak / راك, distinct du contenu OmniVoice',
    root.querySelector('[data-exercise-step]')?.getAttribute('data-exercise-step') === '16' && t.includes('« être »') && t.includes('rak / راك'));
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
  root.querySelector('button[aria-label="Retour"]').click(); await tick();
  const verbUnitBtn = [...root.querySelectorAll('button')].filter(b => b.textContent.trim() === '👁')[2];
  if (!verbUnitBtn) throw new Error('Bouton « 👁 » de l\'unité Verbes & actions introuvable');
  verbUnitBtn.click(); await tick();
  t = text();
  check('UnitBrowser Verbes & actions : arwa7, son sens et son exemple sont rendus',
    t.includes('arwa7') && t.includes('أرواح') && t.includes('viens (impératif, masculin) (variante 1)') &&
    t.includes('arwa7 wella nro7.') && t.includes('Viens, sinon je pars.'));
  check('UnitBrowser Verbes & actions : variante féminine arwa7i rendue',
    t.includes('arwa7i') && t.includes('أرواحي') && t.includes('viens (impératif, féminin) (variante 2)'));
  root.querySelector('button[aria-label="Retour"]').click(); await tick();
  const streakDayKey = (offset = 0) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const saveProgress = progress => {
    dom.window.localStorage.setItem('darija-v3', JSON.stringify({ contentV: 2, ...progress }));
    dom.window.dispatchEvent(new dom.window.Event('storage'));
  };
  const streakIcon = () => root.querySelector('[data-streak-icon]');
  const streakDialog = () => root.querySelector('[data-streak-reminder]');
  const shareStreak = () => root.querySelector('[data-share-streak]');
  const shareControlsDisabled = () => {
    const section = shareStreak();
    return section?.dataset.shareStreak === 'disabled' && section.querySelector('button').disabled && section.querySelector('input').disabled;
  };
  const normalizedColor = element => element.style.color.replace(/\s/g, '');
  check('Série inactive : flamme neutre et aucun rappel sans historique',
    streakIcon()?.dataset.streakState === 'inactive' && !streakDialog());

  saveProgress({
    done: { 0: 1 }, unlocked: 1,
    practice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1 },
    lessonPractice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1 }
  });
  await tick();
  let icon = streakIcon();
  let dialog = streakDialog();
  check('Série en cours sans leçon du jour : flamme SVG rouge et pop-up automatique',
    icon?.tagName === 'BUTTON' && icon.dataset.streakState === 'reminder' &&
    ['rgb(255,75,75)', '#ff4b4b'].includes(normalizedColor(icon)) &&
    icon.querySelector('svg')?.getAttribute('fill') === 'currentColor' && dialog?.getAttribute('aria-modal') === 'true',
    icon ? `couleur ${normalizedColor(icon)}` : 'icône absente');
  check('Pop-up de série : encouragement et accès à la prochaine leçon',
    dialog?.textContent.includes('Ta série de 2 jours est en danger !') &&
    dialog?.textContent.includes('Ta leçon du jour n’a pas encore été validée.') &&
    [...dialog.querySelectorAll('button')].some(button => button.textContent.trim() === 'Faire ma leçon 2'));
  check('Partage de série : bouton et champ désactivés tant que la leçon du jour est à faire',
    shareControlsDisabled() && shareStreak().textContent.includes('Termine ta leçon du jour pour activer le partage de série.'));

  saveProgress({
    done: { 0: 1 }, unlocked: 1,
    practice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1, [streakDayKey(0)]: 1 },
    lessonPractice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1, [streakDayKey(0)]: 1 }
  });
  await tick();
  icon = streakIcon();
  check('Leçon du jour validée : pop-up retiré et flamme orange',
    !streakDialog() && icon?.dataset.streakState === 'active' &&
    ['rgb(255,150,0)', '#ff9600'].includes(normalizedColor(icon)));
  check('Partage de série : bouton et champ activés après validation de la leçon du jour',
    shareStreak()?.dataset.shareStreak === 'enabled' && !shareStreak().querySelector('button').disabled &&
    !shareStreak().querySelector('input').disabled);

  saveProgress({
    done: { 0: 1 }, unlocked: 1,
    practice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1, [streakDayKey(0)]: 1 },
    lessonPractice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1, [streakDayKey(0)]: 0 }
  });
  await tick();
  check('Révision seule : elle ne remplace pas la leçon du jour dans le rappel',
    !!streakDialog() && streakIcon()?.dataset.streakState === 'reminder');
  check('Partage de série : une révision seule ne débloque pas le bouton', shareControlsDisabled());

  clickButton('Plus tard'); await tick();
  check('Pop-up refermable : il reste fermé pour la journée, sans masquer l’alerte',
    !streakDialog() && streakIcon()?.dataset.streakState === 'reminder');
  streakIcon().click(); await tick();
  check('Flamme rouge : elle rouvre le rappel après une fermeture',
    !!streakDialog());
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await tick();
  check('Pop-up de série : fermeture avec la touche Échap', !streakDialog());

  streakIcon().click(); await tick();
  clickButton('Faire ma leçon 2'); await tick();
  check('Bouton d’incitation : ouverture directe de la leçon 2 sans pop-up',
    !streakDialog() && !!root.querySelector('button[aria-label="Fermer la leçon"]'));
  root.querySelector('button[aria-label="Fermer la leçon"]').click(); await tick();
  saveProgress({}); await tick();
  check('Retour à zéro : alerte et pop-up disparaissent', streakIcon()?.dataset.streakState === 'inactive' && !streakDialog());

  check('Notification quotidienne : activation explicite proposée sans envoi préalable',
    !!root.querySelector('[data-enable-notifications]') && sentNotifications.length === 0);
  saveProgress({
    done: { 0: 1 }, unlocked: 1,
    practice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1 },
    lessonPractice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1 }
  });
  await tick();
  if (streakDialog()) clickButton('Plus tard');
  const RealDate = dom.window.Date;
  const fixedNow = new RealDate();
  fixedNow.setHours(8, 30, 0, 0);
  dom.window.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [fixedNow.getTime()])); }
    static now() { return fixedNow.getTime(); }
  };
  const originalSetTimeout = dom.window.setTimeout.bind(dom.window);
  let dailyTimer = null;
  dom.window.setTimeout = (callback, delay, ...args) => {
    if (delay > 60 * 60 * 1000) {
      dailyTimer = { callback, delay };
      return 999999;
    }
    return originalSetTimeout(callback, delay, ...args);
  };
  root.querySelector('[data-enable-notifications]').click();
  await tick(); await tick();
  dom.window.setTimeout = originalSetTimeout;
  const firstNotification = sentNotifications[0];
  check('Notification à 8 h : permission, contenu et ouverture de la leçon 2',
    sentNotifications.length === 1 && !!root.querySelector('[data-notification-status="granted"]') &&
    firstNotification?.title === 'Ta série de 2 jours est en danger !' &&
    firstNotification?.options.body.includes('Ta leçon 2 t’attend.') &&
    firstNotification?.options.icon === './assets/icon-192.png' &&
    firstNotification?.options.tag === 'darjalingo-lecon-quotidienne');
  const expectedNextNotification = new RealDate(fixedNow);
  expectedNextNotification.setHours(8, 0, 0, 0);
  expectedNextNotification.setDate(expectedNextNotification.getDate() + 1);
  check('Notification quotidienne : minuteur programmé pour le prochain 8 h',
    !!dailyTimer && Math.abs(dailyTimer.delay - (expectedNextNotification.getTime() - fixedNow.getTime())) < 1000,
    dailyTimer ? `délai ${dailyTimer.delay} ms` : 'minuteur absent');

  dom.window.dispatchEvent(new dom.window.Event('focus')); await tick();
  check('Notification quotidienne : un seul envoi par jour malgré les reprises au focus',
    sentNotifications.length === 1 && dom.window.localStorage.getItem('darija-daily-notification-day') === streakDayKey(0));
  saveProgress({
    done: { 0: 1 }, unlocked: 1,
    practice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1, [streakDayKey(0)]: 1 },
    lessonPractice: { [streakDayKey(-2)]: 1, [streakDayKey(-1)]: 1, [streakDayKey(0)]: 1 }
  });
  await tick();
  dom.window.dispatchEvent(new dom.window.Event('focus')); await tick();
  check('Notification quotidienne : aucun envoi si la leçon du jour est validée', sentNotifications.length === 1);

  fixedNow.setDate(fixedNow.getDate() + 1);
  fixedNow.setHours(7, 30, 0, 0);
  saveProgress({
    done: { 0: 1 }, unlocked: 1,
    practice: { [streakDayKey(-1)]: 1, [streakDayKey(0)]: 1 },
    lessonPractice: { [streakDayKey(-1)]: 1, [streakDayKey(0)]: 1 }
  });
  await tick();
  dom.window.dispatchEvent(new dom.window.Event('focus')); await tick();
  check('Notification quotidienne : aucun envoi avant 8 h le lendemain', sentNotifications.length === 1);
  fixedNow.setHours(8, 0, 0, 0);
  dailyTimer.callback(); await tick();
  check('Notification quotidienne : envoi à 8 h le lendemain avec une nouvelle date de déduplication',
    sentNotifications.length === 2 && dom.window.localStorage.getItem('darija-daily-notification-day') === streakDayKey(1));

  sentNotifications[1].onclick(); await tick();
  check('Clic sur la notification : focus sur l’app, fermeture et ouverture directe de la leçon',
    windowFocused && sentNotifications[1].closed && !streakDialog() &&
    !!root.querySelector('button[aria-label="Fermer la leçon"]'));
  dom.window.Date = RealDate;
} catch (e) {
  check('Parcours des onglets et rappel de série', false, e.message);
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
