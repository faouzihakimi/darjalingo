(async function() {
  const root = document.getElementById('root');
  async function load(name) {
    const response = await fetch('./data/' + name + '.json');
    if (!response.ok) throw new Error('Chargement impossible: ' + name + ' (' + response.status + ')');
    return response.json();
  }
  try {
    const [VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, audio, grammarTest, conjugationTest] = await Promise.all([
      load('vocab'), load('sentences'), load('unit-order'), load('alphabet'), load('audio'), load('grammar-test'), load('conjugation-test')
    ]);
    if (!Array.isArray(VOCAB) || !Array.isArray(SENTENCES) || !Array.isArray(UNIT_ORDER) || !Array.isArray(ALPHABET) || !audio || !audio.vocab || !Array.isArray(audio.alphabet) || !grammarTest || !Array.isArray(grammarTest.items) || !conjugationTest || !Array.isArray(conjugationTest.items)) {
      throw new Error('Données invalides');
    }
    if (new Set(VOCAB.map(v => v && v.i)).size !== VOCAB.length) throw new Error('Identifiants de fiches invalides');
    const entries = [...Object.values(audio.vocab), ...audio.alphabet, ...Object.values(audio.grammar || {}), ...Object.values(audio.conjugation || {})];
    if (entries.some(entry => !entry || typeof entry.file !== 'string' || !/^(audio\/(vocab|alphabet|grammar|conjugation)\/)[A-Za-z0-9._-]+$/.test(entry.file))) {
      throw new Error('Manifeste audio invalide');
    }
    if (typeof window.startDarija !== 'function') throw new Error('Application absente');
    if (grammarTest.items.some(item => !item.id || !item.display || !item.tts || !audio.grammar || !audio.grammar[item.id])) {
      throw new Error('Manifeste grammaire invalide');
    }
    if (conjugationTest.items.some(item => !item.id || !item.display || !item.tts) || new Set(conjugationTest.items.map(item => item.display)).size !== conjugationTest.items.length) {
      throw new Error('Manifeste conjugaison invalide');
    }
    const AUDIO = Object.fromEntries(Object.entries(audio.vocab).map(([id, entry]) => [id, './' + entry.file]));
    const ALPHABET_AUDIO = audio.alphabet.map(entry => './' + entry.file);
    const GRAMMAR_AUDIO = Object.fromEntries(grammarTest.items.map(item => [item.display, {
      src: './' + audio.grammar[item.id].file,
      tts: item.tts,
      validated: item.validationStatus === 'valid'
    }]));
    const CONJUGATION_AUDIO = Object.fromEntries(conjugationTest.items.map(item => {
      const entry = audio.conjugation && audio.conjugation[item.id];
      return [item.display, {
        src: entry ? './' + entry.file : null,
        tts: item.tts,
        validated: item.validationStatus === 'valid'
      }];
    }));
    root.className = '';
    root.textContent = '';
    window.startDarija({ VOCAB, SENTENCES, UNIT_ORDER, ALPHABET, AUDIO, ALPHABET_AUDIO, GRAMMAR_AUDIO, CONJUGATION_AUDIO });
  } catch (error) {
    root.className = 'load-error';
    root.textContent = 'Impossible de charger darjalingo. Vérifie que tous les fichiers du dossier sont présents, puis recharge la page.';
    console.error(error);
  }
})();
