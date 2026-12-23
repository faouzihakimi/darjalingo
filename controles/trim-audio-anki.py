#!/usr/bin/env python3
"""Pilote volet A : trimmer les silences des audios Anki et encoder en mp3.
Entrée : mapping_vocab_anki.json + liste d'ids pilote.
Sortie : mp3 trimmés dans out/ + rapport qualité."""
import json, os, array, sys
import miniaudio
from miniaudio import decode_file, SampleFormat
import lameenc

SR = 24000  # voix : 24 kHz mono suffisant

def load_pcm(path):
    dec = decode_file(path, output_format=SampleFormat.SIGNED16, nchannels=1, sample_rate=SR)
    return array.array('h', dec.samples)

def trim_silence(arr, sr=SR, thresh_ratio=0.06, margin_ms=120):
    """Coupe le silence début/fin basé sur l'énergie (fenêtres 20 ms)."""
    win = int(sr * 0.02)
    n = len(arr) // win
    energies = []
    for i in range(n):
        chunk = arr[i*win:(i+1)*win]
        energies.append(sum(abs(x) for x in chunk) / max(1, len(chunk)))
    if not energies:
        return arr, 0, 0, 0.0
    maxe = max(energies)
    if maxe == 0:
        return arr, 0, 0, 0.0
    thresh = maxe * thresh_ratio
    start = next((i for i, e in enumerate(energies) if e > thresh), 0)
    end = next((i for i in range(len(energies)-1, -1, -1) if energies[i] > thresh), len(energies)-1)
    margin = int(sr * margin_ms / 1000)
    s = max(0, start*win - margin)
    e = min(len(arr), (end+1)*win + margin)
    speech_ms = (end - start + 1) * 20
    total_ms = len(energies) * 20
    return arr[s:e], s, e, speech_ms / max(1, total_ms)

def encode_mp3(arr, out_path, bitrate=64):
    enc = lameenc.Encoder()
    enc.set_bit_rate(bitrate)
    enc.set_in_sample_rate(SR)
    enc.set_channels(1)
    enc.set_quality(2)
    data = enc.encode(arr.tobytes())
    data += enc.flush()
    with open(out_path, 'wb') as f:
        f.write(data)
    return len(data)

def main():
    with open('mapping_vocab_anki.json') as f:
        mapping = {m['vocab_id']: m for m in json.load(f)}
    pilot_ids = ['alg-0008', 'dar-0000', 'alg-0005', 'dar-0007', 'alg-0010',
                 'dar-0038', 'alg-0000', 'dar-0040', 'dar-0042', 'alg-0009']
    os.makedirs('out', exist_ok=True)
    report = []
    for vid in pilot_ids:
        m = mapping.get(vid)
        if not m:
            print(f"{vid}: PAS de mapping")
            continue
        arr = load_pcm(m['file'])
        dur_orig = len(arr) / SR
        trimmed, s, e, ratio = trim_silence(arr)
        dur_trim = len(trimmed) / SR
        out = f"out/{vid}.mp3"
        size = encode_mp3(trimmed, out)
        # Niveau crête pour détecter saturation/beaucoup de bruit
        peak = max(abs(x) for x in trimmed) if trimmed else 0
        report.append({
            'id': vid, 'fr': m['vocab_fr'], 'source': m['source'],
            'fname': m['fname'], 'dur_orig': round(dur_orig, 2),
            'dur_trim': round(dur_trim, 2), 'speech_ratio': round(ratio, 2),
            'mp3_bytes': size, 'peak': peak, 'file': out
        })
        print(f"{vid:10} | {m['vocab_fr'][:30]:30} | {dur_orig:5.2f}s -> {dur_trim:5.2f}s "
              f"(parole {ratio:.0%}) | peak {peak:6} | {size//1024} Ko <- {m['fname'][:35]}")
    with open('out/pilote_report.json', 'w') as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print("\nRapport: out/pilote_report.json")

if __name__ == '__main__':
    main()
