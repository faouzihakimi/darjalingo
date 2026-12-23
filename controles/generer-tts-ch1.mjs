#!/usr/bin/env node
/*
 * Génère les TTS du chapitre 1 (Salutations & politesse) pour les fiches sans audio Premiers_200.
 * - Modèle voxtral-mini-tts-3-0, voix voice_479 (cohérent avec regenerer-audio-vocab.mjs)
 * - Bruts conservés dans /tmp/darija-refs/tts_raw/ pour ré-ajuster le rate SANS recalled l'API
 * - Post-traitement ffmpeg atempo (rate ajusté, pitch préservé) -> darjalingo_src/audio/vocab/
 * - Met à jour data/audio.json (sha256 + bytes)
 *
 * Usage : node controles/generer-tts-ch1.mjs [rate]   (rate défaut 0.85)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'darjalingo_src');
const RAW = '/tmp/darija-refs/tts_raw';
const FFMPEG = process.env.FFMPEG || path.join(process.env.HOME, '.local/bin/ffmpeg');
const RATE = process.argv[2] || '0.85';
const MODEL = 'voxtral-mini-tts-3-0';
const VOICE = process.env.TTS_VOICE || 'voice_479';

fs.mkdirSync(RAW, { recursive: true });

const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const m = envText.match(/^VOXTRAL_API_KEY=(.+)$/m) || envText.match(/^VOXTRAL_API_KEY=(.+)$/m) || envText.match(/^VOXSTRAL_API_KEY=(.+)$/m);
if (!m) { console.error('Clé API absente du .env'); process.exit(1); }
const KEY = m[1].trim().replace(/^["']|["']$/g, '');

const VOCAB = JSON.parse(fs.readFileSync(path.join(SRC, 'data', 'vocab.json'), 'utf8'));
const UNIT_ORDER = JSON.parse(fs.readFileSync(path.join(SRC, 'data', 'unit-order.json'), 'utf8'));
const audioPath = path.join(SRC, 'data', 'audio.json');
const audio = JSON.parse(fs.readFileSync(audioPath, 'utf8'));
const ids = JSON.parse(fs.readFileSync('/tmp/darija-refs/tts_ch1_ids.json', 'utf8'));

function sourceText(ar) {
  return ar.split('/')[0].replace(/\s*\([^)]*\)/g, '').replace(/…/g, '...').trim();
}

let ok = 0, fail = 0;
for (const id of ids) {
  const card = VOCAB.find(v => v.i === id);
  if (!card) { console.log(`${id}: fiche introuvable`); fail++; continue; }
  const input = sourceText(card.ar);
  const rawPath = path.join(RAW, `${id}.mp3`);
  const outPath = path.join(SRC, 'audio', 'vocab', `${id}.mp3`);
  try {
    // 1. Génération brute (réutilisée si déjà présente pour éviter un recalled API)
    if (!fs.existsSync(rawPath)) {
      const res = await fetch('https://api.mistral.ai/v1/audio/speech', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, input, voice_id: VOICE, response_format: 'mp3' })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status + ' : ' + (await res.text()).slice(0, 120));
      const j = await res.json();
      const buf = Buffer.from(j.audio_data || '', 'base64');
      if (buf.length < 100) throw new Error('audio trop petit');
      fs.writeFileSync(rawPath, buf);
    }
    // 2. Rate ajusté via atempo (pitch préservé)
    execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', rawPath, '-af', `atempo=${RATE}`,
      '-ar', '24000', '-ac', '1', '-b:a', '64k', outPath], { stdio: 'pipe' });
    const buf = fs.readFileSync(outPath);
    audio.vocab = audio.vocab || {};
    audio.vocab[id] = {
      file: `audio/vocab/${id}.mp3`,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      bytes: buf.length
    };
    console.log(`${id}: OK « ${input.slice(0, 40)} » -> ${buf.length} octets (atempo=${RATE})`);
    ok++;
  } catch (e) {
    console.log(`${id}: ÉCHEC — ${e.message}`);
    fail++;
  }
}
fs.writeFileSync(audioPath, JSON.stringify(audio));
console.log(`\n${ok} générés, ${fail} échecs. audio.json: ${Object.keys(audio.vocab).length} entrées vocab.`);
