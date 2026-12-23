#!/usr/bin/env node
/*
 * Vérifie des audios vocab par transcription Mistral (Voxtral STT).
 * Base de comparaison : l'écriture arabe (champ `ar` de vocab.json).
 *
 * Comparison affinée :
 * - normalisation Unicode, diacritiques, variantes de alef, ta marbuta, alef maksura
 * - ponctuation arabe et latine supprimée
 * - annotations latines « (m) », « (f) » ignorées ; variantes « A / B » : le transcript
 *   est accepté s'il correspond à L'UNE des variantes
 * - transcript en alphabet latin : comparé approximativement au champ `la`
 * - gravité : « fort » si le squelette consonantique diffère (consonne en trop/
 *   manquante — correspond aux « syllabes en trop » signalées), « faible » si seule
 *   l'orthographe des voyelles diffère (variance probable du STT)
 *
 * Usage :
 *   node controles/verifier-audio-lecon.mjs                    # leçon 0
 *   node controles/verifier-audio-lecon.mjs lecon 3
 *   node controles/verifier-audio-lecon.mjs unite 0             # 1re unité
 *   node controles/verifier-audio-lecon.mjs unite "Nom unité"
 * Clé API lue depuis .env (VOXTRAL_API_KEY ou VOXSTRAL_API_KEY) — jamais affichée.
 * Limite : STT peu fiable sur le darija — un suspect reste à confirmer à l'oreille.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SRC = path.join(ROOT, 'darjalingo_src');
const CHUNK = 6;
const MODEL = process.env.STT_MODEL || 'voxtral-mini-transcribe-3-0';
const CONCURRENCY = 5;

/* ---------- clé API (jamais affichée) ---------- */
const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const keyMatch = envText.match(/^VOXTRAL_API_KEY=(.+)$/m) || envText.match(/^VOXSTRAL_API_KEY=(.+)$/m);
if (!keyMatch) { console.error('Clé API absente du .env'); process.exit(1); }
const KEY = keyMatch[1].trim().replace(/^["']|["']$/g, '');

/* ---------- sélection des cartes ---------- */
const VOCAB = JSON.parse(fs.readFileSync(path.join(SRC, 'data', 'vocab.json'), 'utf8'));
const UNIT_ORDER = JSON.parse(fs.readFileSync(path.join(SRC, 'data', 'unit-order.json'), 'utf8'));
const audio = JSON.parse(fs.readFileSync(path.join(SRC, 'data', 'audio.json'), 'utf8'));

const MODE = process.argv[2] || 'lecon';
const ARG = process.argv[3];
let cards, label, reportName;
if (MODE === 'unite') {
  const unit = (ARG === undefined || ARG === '') ? UNIT_ORDER[0]
    : (isNaN(Number(ARG)) ? ARG : UNIT_ORDER[Number(ARG)]);
  if (!unit) { console.error('Unité inconnue :', ARG); process.exit(1); }
  cards = VOCAB.filter(v => v.th === unit);
  label = `unité « ${unit} »`;
  reportName = `RAPPORT-AUDIO-UNITE-${unit.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`;
} else {
  const LESSON = Number(ARG || 0);
  cards = VOCAB.filter(v => Math.floor(v.ls / CHUNK) === LESSON);
  label = `leçon ${LESSON}`;
  reportName = `RAPPORT-AUDIO-LECON-${LESSON}.json`;
}
if (!cards.length) { console.error('Aucune carte pour', label); process.exit(1); }
console.log(`${label} : ${cards.length} cartes à vérifier (modèle ${MODEL})`);

/* ---------- normalisation ---------- */
const ARABIC_RE = /[\u0600-\u06FF]/;
function stripAnnotations(s) {
  // retire les annotations latines entre parenthèses : « (m) », « (f) », etc.
  return s.replace(/\s*\([^)]*[A-Za-z][^)]*\)/g, ' ');
}
function variants(s) {
  // une fiche peut contenir plusieurs variantes séparées par « / »
  return stripAnnotations(s).split('/').map(v => v.trim()).filter(Boolean);
}
function normalize(s) {
  return s.normalize('NFC')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')                       // diacritiques + tatweel
    .replace(/[أإآٱ]/g, 'ا')                                            // variantes de alef
    .replace(/ة/g, 'ه')                                                 // ta marbuta
    .replace(/ى/g, 'ي')                                                 // alef maksura
    .replace(/[\u060C\u061B\u061F\u066A-\u066D\u06D4\u06DE.,!?;:'"«»…\-–—]/g, ' ') // ponctuation AR + latine
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const normNoSpace = s => normalize(s).replace(/ /g, '');
// squelette consonantique : on retire les lettres-voyelles (ا و ي ى)
const skeleton = s => normalize(s).replace(/[اويى]/g, '').replace(/ /g, '');
const normLatin = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/* ---------- transcription ---------- */
async function transcribe(filePath) {
  const buf = fs.readFileSync(filePath);
  const fd = new FormData();
  fd.append('model', MODEL);
  fd.append('file', new Blob([buf], { type: 'audio/mpeg' }), path.basename(filePath));
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch('https://api.mistral.ai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + KEY },
        body: fd
      });
      if (res.status === 429 || res.status >= 500) throw new Error('HTTP ' + res.status);
      if (!res.ok) throw new Error('HTTP ' + res.status + ' : ' + (await res.text()).slice(0, 200));
      const j = await res.json();
      return j.text || j.transcript || JSON.stringify(j).slice(0, 200);
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise(r => setTimeout(r, 2000 * attempt));
    }
  }
}

/* ---------- comparaison ---------- */
function wordDiff(expected, got) {
  const exp = normalize(expected).split(' ').filter(Boolean);
  const gt = normalize(got).split(' ').filter(Boolean);
  return {
    extra: gt.filter(w => !exp.includes(w)),
    missing: exp.filter(w => !gt.includes(w))
  };
}

function compare(card, transcript) {
  const vars = variants(card.ar);
  const tNoSpace = normNoSpace(transcript);

  // transcript en alphabet latin : comparaison approximative avec `la`
  if (!ARABIC_RE.test(transcript)) {
    const laOk = card.la && normLatin(card.la) === normLatin(transcript);
    return {
      exact: !!laOk, latin: true, gravite: laOk ? null : 'info',
      attendu: card.ar, transcrit: transcript,
      mots_en_trop: [], mots_manquants: [],
      note: laOk ? 'transcrit en latin, correspond à la translittération' : 'transcrit en alphabet latin — comparaison arabe impossible'
    };
  }

  // correspond à l'une des variantes ?
  const best = vars.find(v => normNoSpace(v) === tNoSpace);
  if (best) return { exact: true, latin: false, gravite: null, attendu: card.ar, transcrit: transcript, mots_en_trop: [], mots_manquants: [] };

  // sinon : variante la plus proche (plus petit nombre de mots différents)
  let bestVar = vars[0], bestDiff = null;
  for (const v of vars) {
    const d = wordDiff(v, transcript);
    const score = d.extra.length + d.missing.length;
    if (!bestDiff || score < bestDiff.score) { bestDiff = { ...d, score }; bestVar = v; }
  }
  const skelDiff = vars.some(v => skeleton(v) === skeleton(transcript));
  return {
    exact: false, latin: false,
    gravite: skelDiff ? 'faible' : 'fort',
    variante_retenue: bestVar,
    attendu: card.ar, transcrit: transcript,
    mots_en_trop: bestDiff.extra, mots_manquants: bestDiff.missing
  };
}

async function verifyCard(c) {
  const entry = audio.vocab[c.i];
  if (!entry) return { id: c.i, fr: c.fr, error: 'pas d\'audio déclaré' };
  const filePath = path.join(SRC, entry.file);
  let transcript;
  try {
    transcript = await transcribe(filePath);
  } catch (e) {
    return { id: c.i, fr: c.fr, error: e.message };
  }
  return { id: c.i, fr: c.fr, la: c.la, ...compare(c, transcript) };
}

/* ---------- exécution parallèle ---------- */
let cursor = 0;
const results = [];
async function worker() {
  while (cursor < cards.length) {
    const c = cards[cursor++];
    const r = await verifyCard(c);
    results.push(r);
    const status = r.error ? 'ERREUR' : (r.exact ? 'ok' : (r.gravite === 'fort' ? 'SUSPECT FORT' : r.gravite === 'info' ? 'info' : 'écart faible'));
    console.log(`${results.length}/${cards.length} ${r.id} (${r.fr}) … ${status}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

/* ---------- rapport ---------- */
const forts = results.filter(r => !r.error && !r.exact && r.gravite === 'fort');
const faibles = results.filter(r => !r.error && !r.exact && r.gravite === 'faible');
const infos = results.filter(r => !r.error && !r.exact && r.gravite === 'info');
const errors = results.filter(r => r.error);

for (const s of [...forts, ...faibles, ...infos]) {
  console.log(`\n${s.gravite === 'fort' ? '⚠ FORT' : s.gravite === 'info' ? 'ℹ info' : '· faible'} ${s.id} (${s.fr})`);
  console.log(`   attendu  : ${s.attendu}`);
  console.log(`   transcrit: ${s.transcrit}`);
  if (s.note) console.log(`   note     : ${s.note}`);
  if (s.mots_en_trop && s.mots_en_trop.length) console.log(`   en trop   : ${s.mots_en_trop.join(' | ')}`);
  if (s.mots_manquants && s.mots_manquants.length) console.log(`   manquants: ${s.mots_manquants.join(' | ')}`);
}

const out = path.join(HERE, reportName);
fs.writeFileSync(out, JSON.stringify({
  cible: label, modele: MODEL, date: new Date().toISOString(),
  total: results.length,
  exacts: results.filter(r => r.exact).length,
  suspects_forts: forts.map(s => s.id),
  suspects_faibles: faibles.map(s => s.id),
  infos: infos.map(s => s.id),
  erreurs: errors.map(e => e.id),
  resultats: results
}, null, 2));
console.log(`\n${results.filter(r => r.exact).length}/${results.length} exacts — ${forts.length} suspect(s) FORT(S), ${faibles.length} écart(s) faible(s), ${infos.length} info(s), ${errors.length} erreur(s). Rapport : ${out}`);
console.log('Rappel : même un suspect « fort » reste à confirmer à l\'oreille (STT peu fiable sur le darija).');
