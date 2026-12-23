#!/usr/bin/env python3
"""Volet B : analyse acoustic en masse des audios Anki pour paramétrer le TTS preset.
Mesure par audio : durée utile (après trim), syllabes détectées (pics d'énergie),
débit (syllabes/s), ratio parole. Agrégation par source + outliers.
Dépendances : miniaudio (pip install --user --break-system-packages miniaudio)."""
import json, array, re, statistics
from miniaudio import decode_file, SampleFormat

SR = 16000

def load_pcm(path):
    dec = decode_file(path, output_format=SampleFormat.SIGNED16, nchannels=1, sample_rate=SR)
    return array.array('h', dec.samples)

def analyze(arr, sr=SR):
    win = int(sr * 0.02)
    n = len(arr) // win
    if n == 0:
        return None
    energies = [sum(abs(x) for x in arr[i*win:(i+1)*win]) / win for i in range(n)]
    maxe = max(energies)
    if maxe == 0:
        return None
    # Seuil relatif au max pour début/fin de parole
    thresh = maxe * 0.06
    voiced = [i for i, e in enumerate(energies) if e > thresh]
    if not voiced:
        return None
    start, end = voiced[0], voiced[-1]
    useful_s = (end - start + 1) * 0.02
    total_s = n * 0.02
    # Syllabes : pics dans la zone voisée, seuil adaptatif
    seg = energies[start:end+1]
    seg_max = max(seg)
    sth = seg_max * 0.25
    peaks = 0
    in_peak = False
    for e in seg:
        if e > sth and not in_peak:
            peaks += 1
            in_peak = True
        elif e < sth * 0.4:
            in_peak = False
    return {
        'total_s': round(total_s, 2),
        'useful_s': round(useful_s, 2),
        'speech_ratio': round(useful_s / total_s, 2),
        'syllables': peaks,
        'rate': round(peaks / useful_s, 2) if useful_s > 0 else 0,
    }

def estimate_syllables_la(la):
    """Estimation grossière : groupes de voyelles dans la 1re variante arabizi."""
    first = re.split(r'[|/]', la)[0]
    first = re.sub(r'\([^)]*\)|[^a-z0-9]', '', first.lower())
    groups = re.findall(r'[aeiouy]+', first)
    return len(groups)

def main():
    with open('mapping_vocab_anki.json') as f:
        mapping = json.load(f)
    results = []
    failures = []
    for m in mapping:
        try:
            arr = load_pcm(m['file'])
            a = analyze(arr)
            if not a:
                failures.append((m['vocab_id'], 'audio silencieux/illisible'))
                continue
            a.update({
                'id': m['vocab_id'], 'fr': m['vocab_fr'], 'la': m['vocab_la'],
                'source': m['source'],
                'la_syllables_est': estimate_syllables_la(m['vocab_la']),
            })
            results.append(a)
        except Exception as e:
            failures.append((m['vocab_id'], str(e)[:80]))
    with open('analyse_anki_detail.json', 'w') as f:
        json.dump(results, f, ensure_ascii=False, indent=1)

    print(f"Audios analysés: {len(results)}/{len(mapping)} (échecs: {len(failures)})")
    for src in ['algerian_darija', 'premiers_200']:
        sub = [r for r in results if r['source'] == src]
        if not sub:
            continue
        print(f"\n=== {src} ({len(sub)} audios) ===")
        print(f"  Durée utile médiane: {statistics.median(r['useful_s'] for r in sub):.2f}s")
        print(f"  Ratio parole médian: {statistics.median(r['speech_ratio'] for r in sub):.0%}")
        print(f"  Syllabes médianes: {statistics.median(r['syllables'] for r in sub):.0f}")
        rates = [r['rate'] for r in sub if r['rate'] > 0]
        print(f"  Débit médian: {statistics.median(rates):.2f} syllabes/s (min {min(rates):.2f}, max {max(rates):.2f})")

    # Outliers : écart syllabes détectées vs estimées (texte arabizi)
    print("\n=== Écarts syllabes audio vs estimation arabizi (|écart| >= 3) ===")
    outliers = [r for r in results if abs(r['syllables'] - r['la_syllables_est']) >= 3]
    outliers.sort(key=lambda r: -abs(r['syllables'] - r['la_syllables_est']))
    for r in outliers[:20]:
        print(f"  {r['id']:10} | {r['fr'][:30]:30} | la: {r['la'][:25]:25} | audio {r['syllables']} syl / texte ~{r['la_syllables_est']} | {r['useful_s']}s")
    print(f"  Total outliers: {len(outliers)}")

    # Mots isolés vs phrases : débit par nombre de mots
    print("\n=== Débit par longueur (mots dans la) ===")
    for label, pred in [('1 mot', lambda r: len(r['la'].split()) == 1),
                        ('2-3 mots', lambda r: 2 <= len(r['la'].split()) <= 3),
                        ('4+ mots', lambda r: len(r['la'].split()) >= 4)]:
        sub = [r for r in results if pred(r) and r['rate'] > 0]
        if sub:
            print(f"  {label:10}: {len(sub):3} audios, débit médian {statistics.median(r['rate'] for r in sub):.2f} syl/s, durée utile médiane {statistics.median(r['useful_s'] for r in sub):.2f}s")

    if failures:
        print(f"\nÉchecs (exemples): {failures[:5]}")

if __name__ == '__main__':
    main()
