#!/usr/bin/env node
/*
 * Corrections suite validation chapitre 1 (annotations utilisateur) :
 * - rate retenu : 1.0 -> ré-application depuis les bruts pour les TTS inchangés
 * - inputs corrigés pour les prononciations signalées (nouvelle génération API)
 * - remplacements audio humain Premiers_200 -> TTS (alg-0017, alg-0000, alg-0011, alg-0009, alg-0009b)
 * - alg-0005 : copie de l'audio dar-0008 (version validée)
 * Rate appliqué : 1.0 (pas d'atempo, copie brute re-formatée).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'darjalingo_src');
const RAW = '/tmp/darija-refs/tts_raw';
const FFMPEG = process.env.FFMPEG || path.join(process.env.HOME, '.local/bin/ffmpeg');
const RATE = '1.0';
const MODEL = 'voxtral-mini-tts-3-0';
const VOICE = process.env.TTS_VOICE || 'voice_479';

const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const m = envText.match(/^VOXTRAL_API_KEY=(.+)$/m) || envText.match(/^VOXSTRAL_API_KEY=(.+)$/m);
const KEY = m[1].trim().replace(/^["']|["']$/g, '');

const audioPath = path.join(SRC, 'data', 'audio.json');
const audio = JSON.parse(fs.readFileSync(audioPath, 'utf8'));
audio.vocab = audio.vocab || {};

// Inputs corrigés dựa sur les annotations (cible = prononciation attendue)
const NEW_INPUTS = {
  'dar-0000': 'صحة',           // « sa »/« osa7a » -> cible sa7a
  'dar-0004': 'صحة',           // idem
  'dar-0042': 'لباس و انت ؟',  // « labassOU » -> cible labas winta (sans diacritiques)
  'dar-0040': 'تبقى على خير',  // « début bizarre » -> sans diacritiques
  'dar-0145': 'لالا صحة',      // « la » -> cible lala sa7a
  'alg-0034': 'يسلمكْ',        // « yesselimo » -> sukun final pour « yesselmek »
  'dar-0136': 'قُولْ ليمّاك تتحلّى', // « 9oll mal prononcé » -> diacritiques
  'alg-0015': 'بْصحتك',        // « besa7tek » -> sukun sur ب pour « bsa7tek »
  'dar-0141': 'فرحتلكْ',       // « fra7tleki » -> sukun final pour « fr7tlek »
  // Remplacements humain Premiers_200 -> TTS :
  'alg-0017': 'السلام عليكم',
  'alg-0000': 'ليلة سعيدة',
  'alg-0011': 'لاباس',
  'alg-0009': 'واش راك',       // variante 1 (m)
  'alg-0009b': 'واش راكي',     // variante 2 (f)
};

// TTS du chapitre 1 à repasser en rate 1.0 depuis les bruts (inputs inchangés)
const CH1_TTS = JSON.parse(fs.readFileSync('/tmp/darija-refs/tts_ch1_ids.json', 'utf8'));

function saveEntry(id, filePath) {
  const buf = fs.readFileSync(filePath);
  audio.vocab[id] = {
    file: `audio/vocab/${id}.mp3`,
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    bytes: buf.length
  };
}

async function generateRaw(id, input) {
  const res = await fetch('https://api.mistral.ai/v1/audio/speech', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, input, voice_id: VOICE, response_format: 'mp3' })
  });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' : ' + (await res.text()).slice(0, 120));
  const j = await res.json();
  const buf = Buffer.from(j.audio_data || '', 'base64');
  if (buf.length < 100) throw new Error('audio trop petit');
  fs.writeFileSync(path.join(RAW, `${id}.mp3`), buf);
}

function applyRate(id) {
  const raw = path.join(RAW, `${id}.mp3`);
  const out = path.join(SRC, 'audio', 'vocab', `${id}.mp3`);
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', raw, '-af', `atempo=${RATE}`,
    '-ar', '24000', '-ac', '1', '-b:a', '64k', out], { stdio: 'pipe' });
  saveEntry(id, out);
}

let apiCalls = 0, reused = 0, failed = 0;

// 1. Fiches à input corrigé / nouveau -> génération API puis rate 1.0
for (const [id, input] of Object.entries(NEW_INPUTS)) {
  try {
    await generateRaw(id, input);
    apiCalls++;
    applyRate(id);
    console.log(`${id}: régénéré « ${input} » (rate ${RATE})`);
  } catch (e) {
    console.log(`${id}: ÉCHEC — ${e.message}`);
    failed++;
  }
}

// 2. Autres TTS du chapitre 1 : rate 1.0 depuis les bruts existants (pas d'appel API)
for (const id of CH1_TTS) {
  if (NEW_INPUTS[id]) continue; // déjà traité
  try {
    if (!fs.existsSync(path.join(RAW, `${id}.mp3`))) {
      console.log(`${id}: brut absent, ignoré`);
      continue;
    }
    applyRate(id);
    reused++;
  } catch (e) {
    console.log(`${id}: ÉCHEC rate — ${e.message}`);
    failed++;
  }
}

// 3. alg-0005 : copie de l'audio dar-0008 (version validée « lala »)
try {
  const src = path.join(SRC, 'audio', 'vocab', 'dar-0008.mp3');
  const dst = path.join(SRC, 'audio', 'vocab', 'alg-0005.mp3');
  fs.copyFileSync(src, dst);
  saveEntry('alg-0005', dst);
  console.log('alg-0005: copie de dar-0008 (version « lala » validée)');
} catch (e) {
  console.log(`alg-0005: ÉCHEC copie — ${e.message}`);
  failed++;
}

fs.writeFileSync(audioPath, JSON.stringify(audio));
console.log(`\nAppels API: ${apiCalls} | rate seul: ${reused} | échecs: ${failed}`);
console.log(`audio.json: ${Object.keys(audio.vocab).length} entrées vocab.`);
