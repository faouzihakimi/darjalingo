#!/usr/bin/env node
/*
 * Régénère des audios vocab avec Mistral TTS depuis le texte ARABE (champ `ar`),
 * puis met à jour data/audio.json (sha256 + taille).
 * Les anciens fichiers restent récupérables via git (ils sont commités).
 *
 * Usage : node controles/regenerer-audio-vocab.mjs <id> [id...]
 *   ex : node controles/regenerer-audio-vocab.mjs alg-0000 alg-0005
 * Voix : TTS_VOICE=<voice_id> (défaut voice_479, « Maryam » arabe).
 * Clé API lue depuis .env (VOXTRAL_API_KEY ou VOXSTRAL_API_KEY) — jamais affichée.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SRC = path.join(ROOT, 'darjalingo_src');
const MODEL = 'voxtral-mini-tts-3-0';
const VOICE = process.env.TTS_VOICE || 'voice_479';

const ids = process.argv.slice(2);
if (!ids.length) { console.error('Usage : node controles/regenerer-audio-vocab.mjs <id> [id...]'); process.exit(1); }

/* ---------- clé API (jamais affichée) ---------- */
const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const keyMatch = envText.match(/^VOXTRAL_API_KEY=(.+)$/m) || envText.match(/^VOXSTRAL_API_KEY=(.+)$/m);
if (!keyMatch) { console.error('Clé API absente du .env'); process.exit(1); }
const KEY = keyMatch[1].trim().replace(/^["']|["']$/g, '');

const VOCAB = JSON.parse(fs.readFileSync(path.join(SRC, 'data', 'vocab.json'), 'utf8'));
const audioPath = path.join(SRC, 'data', 'audio.json');
const audio = JSON.parse(fs.readFileSync(audioPath, 'utf8'));

/* lexique de prononciation darija (phoneme_hints) — voir controles/phoneme-hints.json */
const hintsPath = path.join(HERE, 'phoneme-hints.json');
const HINTS = fs.existsSync(hintsPath) ? JSON.parse(fs.readFileSync(hintsPath, 'utf8')) : {};
function hintsFor(input) {
  const out = {};
  for (const w of input.split(/[\s،,.!?؟…«»"'()\-]+/).filter(Boolean)) {
    if (HINTS[w] && !w.startsWith('_')) out[w] = HINTS[w];
  }
  return Object.keys(out).length ? out : undefined;
}

/* texte source : arabe, première variante si « A / B », annotations « (m) » retirées */
function sourceText(ar) {
  return ar.split('/')[0].replace(/\s*\([^)]*\)/g, '').trim();
}

for (const id of ids) {
  const card = VOCAB.find(v => v.i === id);
  const entry = audio.vocab[id];
  if (!card || !entry) { console.log(`${id} : introuvable (fiche ou entrée audio)`); continue; }
  const input = sourceText(card.ar);
  const hints = hintsFor(input);
  try {
    const res = await fetch('https://api.mistral.ai/v1/audio/speech', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, input, voice_id: VOICE, ...(hints ? { phoneme_hints: hints } : {}), response_format: 'mp3' })
    });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' : ' + (await res.text()).slice(0, 200));
    const j = await res.json();
    const buf = Buffer.from(j.audio_data || '', 'base64');
    if (buf.length < 100) throw new Error('audio trop petit');
    const filePath = path.join(SRC, entry.file);
    fs.writeFileSync(filePath, buf);
    entry.sha256 = crypto.createHash('sha256').update(buf).digest('hex');
    entry.bytes = buf.length;
    console.log(`${id} régénéré depuis « ${input} » → ${entry.file} (${buf.length} octets)`);
  } catch (e) {
    console.log(`${id} : ÉCHEC — ${e.message}`);
  }
}
fs.writeFileSync(audioPath, JSON.stringify(audio));
console.log('audio.json mis à jour (sha256 + bytes).');
