#!/usr/bin/env node
/*
 * Génère les audios TTS (Mistral Voxtral) pour les onglets Grammaire et Conjugaison.
 * Source texte : l'arabe de app.js (GRAMMAR / VERBS), en priorité sur la translittération.
 *
 * Usage : node controles/generate-tts-audio.mjs [--force]
 * Clé API lue depuis .env (VOXTRAL_API_KEY ou VOXSTRAL_API_KEY) — jamais affichée ni journalisée.
 * Voix surchargeable : TTS_VOICE=<voice_id> (défaut : voice_479, « Maryam » arabe).
 * Idempotent : les fichiers déjà présents sont ignorés (sauf --force).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SRC = path.join(ROOT, 'darjalingo_src');
const MODEL = 'voxtral-mini-tts-3-0';
const VOICE = process.env.TTS_VOICE || 'voice_479';
const CONCURRENCY = 5;
const ONLY = process.argv.slice(2).filter(a => a !== '--force');
const FORCE = process.argv.includes('--force') || ONLY.length > 0;

/* ---------- clé API (jamais affichée) ---------- */
const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const keyMatch = envText.match(/^VOXTRAL_API_KEY=(.+)$/m) || envText.match(/^VOXSTRAL_API_KEY=(.+)$/m);
if (!keyMatch) { console.error('Clé API absente du .env (VOXTRAL_API_KEY)'); process.exit(1); }
const KEY = keyMatch[1].trim().replace(/^["']|["']$/g, '');

/* ---------- manifeste : extraction de l'arabe depuis app.js ---------- */
const appSrc = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');
function extract(name) {
  const start = appSrc.indexOf('const ' + name + '=[');
  const end = appSrc.indexOf('];', start);
  if (start < 0 || end < 0) throw new Error('Bloc ' + name + ' introuvable dans app.js');
  return vm.runInNewContext(appSrc.slice(start + ('const ' + name + '=').length, end + 1));
}
const GRAMMAR = extract('GRAMMAR');
const VERBS = extract('VERBS');

const items = [];
GRAMMAR.forEach((g, gi) => g.e.forEach((e, ei) => {
  items.push({ id: `gram-${gi}-${ei}`, bucket: 'grammar', ar: e[1] });
}));
for (const v of VERBS) {
  items.push({ id: `conj-${v.inf}-inf`, bucket: 'conjugation', ar: v.ar });
  for (const t of ['past', 'present', 'future']) {
    let forms = v[t];
    if (t === 'future' && !v.future) forms = v.present.map(x => ['ra7 ' + x[0], 'رَاحْ ' + x[1]]);
    if (!forms) forms = v.present;
    forms.forEach((f, fi) => {
      items.push({ id: `conj-${v.inf}-${t}-${fi}`, bucket: 'conjugation', ar: f[1] });
    });
  }
}
const allItems = items.slice();
items.length = 0;
items.push(...(ONLY.length ? allItems.filter(i => ONLY.includes(i.id)) : allItems));
if (ONLY.length) console.log(`Filtre : ${items.length} fichier(s) ciblé(s) sur ${allItems.length}`);
console.log(`Manifeste : ${items.length} textes (${items.filter(i => i.bucket === 'grammar').length} grammaire, ${items.filter(i => i.bucket === 'conjugation').length} conjugaison)`);

/* ---------- lexique de prononciation darija (phoneme_hints) ---------- */
const hintsPath = path.join(HERE, 'phoneme-hints.json');
const HINTS = fs.existsSync(hintsPath) ? JSON.parse(fs.readFileSync(hintsPath, 'utf8')) : {};
function hintsFor(input) {
  const out = {};
  for (const w of input.split(/[\s،,.!?؟…«»"'()\-]+/).filter(Boolean)) {
    if (HINTS[w] && !w.startsWith('_')) out[w] = HINTS[w];
  }
  return Object.keys(out).length ? out : undefined;
}

/* ---------- synthèse ---------- */
function relPath(item) { return `audio/${item.bucket}/${item.id}.mp3`; }

async function synth(item) {
  const file = path.join(SRC, relPath(item));
  if (!FORCE && fs.existsSync(file) && fs.statSync(file).size > 100) return { id: item.id, skipped: true };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const hints = hintsFor(item.ar);
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch('https://api.mistral.ai/v1/audio/speech', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, input: item.ar, voice_id: VOICE, ...(hints ? { phoneme_hints: hints } : {}), response_format: 'mp3' })
      });
      if (res.status === 429 || res.status >= 500) throw new Error('HTTP ' + res.status + ' (réessai)');
      if (!res.ok) throw new Error('HTTP ' + res.status + ' : ' + (await res.text()).slice(0, 200));
      const j = await res.json();
      const buf = Buffer.from(j.audio_data || '', 'base64');
      if (buf.length < 100) throw new Error('audio reçu trop petit (' + buf.length + ' octets)');
      fs.writeFileSync(file, buf);
      return { id: item.id, bytes: buf.length };
    } catch (e) {
      if (attempt === 4) return { id: item.id, error: e.message };
      await new Promise(r => setTimeout(r, 2000 * attempt));
    }
  }
}

let cursor = 0;
const results = [];
async function worker() {
  while (cursor < items.length) {
    const item = items[cursor++];
    const r = await synth(item);
    results.push(r);
    if (results.length % 25 === 0) console.log(`progression : ${results.length}/${items.length}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

/* ---------- déclaration dans data/audio.json (sha256 + taille) ---------- */
const audioPath = path.join(SRC, 'data', 'audio.json');
const audio = JSON.parse(fs.readFileSync(audioPath, 'utf8'));
audio.grammar = audio.grammar || {};
audio.conjugation = audio.conjugation || {};
let declared = 0;
for (const item of items) {
  const p = path.join(SRC, relPath(item));
  if (!fs.existsSync(p)) continue;
  const buf = fs.readFileSync(p);
  audio[item.bucket][item.id] = {
    file: relPath(item),
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    bytes: buf.length
  };
  declared++;
}
fs.writeFileSync(audioPath, JSON.stringify(audio));

const errors = results.filter(r => r.error);
const generated = results.filter(r => r.bytes).length;
const skipped = results.filter(r => r.skipped).length;
console.log(`Terminé : ${generated} générés, ${skipped} déjà présents, ${declared} déclarés dans audio.json, ${errors.length} erreur(s)`);
if (errors.length) {
  errors.slice(0, 10).forEach(e => console.log('ERREUR', e.id, '—', e.error));
  process.exit(1);
}
