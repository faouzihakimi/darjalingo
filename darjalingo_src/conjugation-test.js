(() => {
  "use strict";

  const STORAGE_KEY = "darjalingo-conjugation-validation-v1";
  const statusLabels = {
    pending: "À écouter",
    valid: "Validé",
    audio: "Audio à régénérer",
    text: "Texte à corriger"
  };
  const textStatusLabels = {
    valid: "Transcription validée"
  };
  const itemsRoot = document.getElementById("items");
  const progress = document.getElementById("progress");
  const filter = document.getElementById("filter");
  const verbFilter = document.getElementById("verb-filter");
  const tenseFilter = document.getElementById("tense-filter");
  const search = document.getElementById("search");
  const exportButton = document.getElementById("export");
  const resetButton = document.getElementById("reset");
  const empty = document.getElementById("empty");
  const toast = document.getElementById("toast");
  let manifest;
  let audioManifest;
  let reviews = {};
  let records = [];
  let toastTimer;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3500);
  }

  function loadReviews() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (!stored || typeof stored !== "object" || Array.isArray(stored)) return;
      Object.entries(stored).forEach(([id, review]) => {
        if (!review || !Object.prototype.hasOwnProperty.call(statusLabels, review.status)) return;
        reviews[id] = {
          status: review.status,
          comment: typeof review.comment === "string" ? review.comment.slice(0, 2000) : "",
          updatedAt: typeof review.updatedAt === "string" ? review.updatedAt : null
        };
      });
    } catch (error) {
      reviews = {};
    }
  }

  function saveReviews() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
    } catch (error) {
      showToast("Le stockage local est indisponible. Exportez les validations pour les conserver.");
    }
  }

  function reviewFor(id) {
    return reviews[id] || { status: "pending", comment: "", updatedAt: null };
  }

  function applyManifestValidation() {
    manifest.items.forEach(item => {
      const existing = reviews[item.id];
      const validatedAt = Date.parse(item.validatedAt || "");
      const reviewedAt = Date.parse(existing ? existing.updatedAt || "" : "");
      const manifestIsNewer = item.validationStatus === "valid" && Number.isFinite(validatedAt) &&
        (!existing || !Number.isFinite(reviewedAt) || reviewedAt <= validatedAt);
      if (manifestIsNewer) {
        reviews[item.id] = {
          status: "valid",
          comment: existing ? existing.comment : "",
          updatedAt: item.validatedAt
        };
        return;
      }
      if (existing || !Object.prototype.hasOwnProperty.call(statusLabels, item.validationStatus)) return;
      reviews[item.id] = {
        status: item.validationStatus,
        comment: "",
        updatedAt: item.validatedAt || null
      };
    });
  }

  function formatBytes(bytes) {
    return `${(bytes / 1024).toFixed(1)} Ko`;
  }

  function formatDate(value) {
    if (!value) return "En cours";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("fr-FR");
  }

  function renderGeneration() {
    const root = document.getElementById("generation-meta");
    const generation = manifest.generation;
    const rows = [
      ["Modèle", `${generation.model} (${generation.libraryVersion})`],
      ["Langue", `${generation.languageLabel} (${generation.language})`],
      ["Réglages", `${generation.steps} étapes · graine ${generation.seed} · ${generation.dtype}`],
      ["Exécution", generation.device],
      ["Audio", `${generation.sampleRate} Hz · WAV mono`],
      ["Formes", `${manifest.uniqueCount} audios pour ${manifest.cellCount} cellules`],
      ["Futur", `${manifest.futurePrefix} (${manifest.futurePrefixArabic})`],
      ["Généré le", formatDate(generation.generatedAt)],
      ["Voix", generation.reference]
    ];
    rows.forEach(([label, value]) => {
      const wrapper = element("div");
      wrapper.append(element("dt", "", label), element("dd", "", value));
      root.append(wrapper);
    });
  }

  function populateFilters() {
    const verbs = new Map();
    const tenses = new Map();
    manifest.items.forEach(item => {
      verbs.set(item.verb, item.verbLabel);
      tenses.set(item.tense, item.tenseLabel);
    });
    verbs.forEach((label, id) => {
      const option = element("option", "", `${label} (${id})`);
      option.value = id;
      verbFilter.append(option);
    });
    tenses.forEach((label, id) => {
      const option = element("option", "", label);
      option.value = id;
      if (![...tenseFilter.options].some(existing => existing.value === id)) tenseFilter.append(option);
    });
  }

  function updateRecord(record) {
    const review = reviewFor(record.item.id);
    record.article.dataset.reviewStatus = review.status;
    record.badge.className = `badge status-${review.status}`;
    record.badge.textContent = statusLabels[review.status];
    record.buttons.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.status === review.status));
    });
    if (record.comment.value !== review.comment) record.comment.value = review.comment;
  }

  function applyFilters() {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    records.forEach(record => {
      const item = record.item;
      const review = reviewFor(item.id);
      const haystack = `${item.display} ${item.verb} ${item.verbLabel} ${item.tenseLabel} ${item.pronouns.join(" ")} ${item.tts}`.toLowerCase();
      const matches = (filter.value === "all" || review.status === filter.value) &&
        (verbFilter.value === "all" || item.verb === verbFilter.value) &&
        (tenseFilter.value === "all" || item.tense === tenseFilter.value) &&
        (!query || haystack.includes(query));
      record.article.hidden = !matches;
      if (matches) visible += 1;
    });
    empty.hidden = visible !== 0;
    return visible;
  }

  function updateSummary() {
    const counts = { pending: 0, valid: 0, audio: 0, text: 0 };
    records.forEach(record => {
      counts[reviewFor(record.item.id).status] += 1;
    });
    const visible = applyFilters();
    progress.textContent = `${counts.valid}/${records.length} validés · ${counts.audio} audio à régénérer · ${counts.text} texte(s) à corriger · ${counts.pending} à écouter · ${visible} affichés`;
  }

  function setStatus(record, status) {
    const previous = reviewFor(record.item.id);
    reviews[record.item.id] = {
      status,
      comment: previous.comment,
      updatedAt: new Date().toISOString()
    };
    saveReviews();
    updateRecord(record);
    updateSummary();
  }

  function createRecord(item, entry) {
    const article = element("article", "item");
    article.dataset.itemId = item.id;
    article.dataset.verb = item.verb;
    article.dataset.tense = item.tense;
    article.dataset.textStatus = item.textStatus;
    article.dataset.reviewStatus = "pending";

    const header = element("div", "item-header");
    const badges = element("div", "badges");
    const reviewBadge = element("span", "badge status-pending", statusLabels.pending);
    const textBadgeClass = item.textStatus === "valid" ? "status-valid" : item.textStatus;
    badges.append(reviewBadge, element("span", `badge ${textBadgeClass}`, textStatusLabels[item.textStatus] || "Transcription OmniVoice"));
    header.append(element("h2", "section-name", `${item.verbLabel} (${item.verb}) · ${item.tenseLabel}`), badges);

    const translit = element("div", "translit", item.display);
    translit.lang = "fr";
    const context = element("p", "context", item.pronouns.join(" · "));
    const arabic = element("div", "arabic", item.tts);
    arabic.dir = "rtl";
    arabic.lang = "ar-DZ";
    const note = element("p", `note ${item.textStatus}`, item.note);

    let audio = null;
    let audioMeta;
    if (entry) {
      audio = element("audio", "audio");
      audio.controls = true;
      audio.preload = "none";
      audio.src = `./${entry.file}`;
      audio.setAttribute("aria-label", `Écouter ${item.display}`);
      audioMeta = element("p", "audio-meta", `${entry.durationSeconds.toFixed(2)} s · ${formatBytes(entry.bytes)} · SHA-256 ${entry.sha256.slice(0, 12)}…`);
      audio.addEventListener("error", () => {
        audioMeta.textContent = "Audio indisponible. Vérifiez que le dossier audio/conjugation est déployé avec la page.";
        audioMeta.classList.add("error");
      });
    } else {
      audioMeta = element("p", "audio-meta error", "Audio pas encore généré.");
    }

    const validation = element("fieldset", "validation");
    validation.append(element("legend", "", "Votre validation"));
    const actions = element("div", "status-actions");
    actions.setAttribute("role", "group");
    actions.setAttribute("aria-label", `Validation de ${item.display}`);
    const buttons = ["valid", "audio", "text", "pending"].map(status => {
      const button = element("button", "status-button", statusLabels[status]);
      button.type = "button";
      button.dataset.status = status;
      button.setAttribute("aria-pressed", "false");
      actions.append(button);
      return button;
    });
    const comment = element("textarea", "comment");
    comment.placeholder = "Commentaire : prononciation, transcription arabe, texte, mot coupé…";
    comment.setAttribute("aria-label", `Commentaire pour ${item.display}`);
    comment.maxLength = 2000;
    validation.append(actions, comment);
    article.append(header, translit, context, arabic, note);
    if (audio) article.append(audio);
    article.append(audioMeta, validation);

    const record = { item, entry, article, badge: reviewBadge, buttons, comment, audioMeta };
    buttons.forEach(button => {
      button.addEventListener("click", () => setStatus(record, button.dataset.status));
    });
    comment.addEventListener("input", () => {
      const previous = reviewFor(item.id);
      reviews[item.id] = {
        status: previous.status,
        comment: comment.value,
        updatedAt: new Date().toISOString()
      };
      saveReviews();
    });
    updateRecord(record);
    return record;
  }

  function validateData() {
    if (!manifest || !Array.isArray(manifest.items) || !manifest.generation || manifest.uniqueCount !== manifest.items.length) {
      throw new Error("Manifeste de conjugaison invalide");
    }
    const ids = new Set();
    const displays = new Set();
    manifest.items.forEach(item => {
      if (!item.id || ids.has(item.id) || !item.display || displays.has(item.display) || !item.tts || !item.verb || !item.tense || !Array.isArray(item.pronouns)) {
        throw new Error("Forme invalide dans le manifeste");
      }
      ids.add(item.id);
      displays.add(item.display);
      const entry = audioManifest.conjugationOmnivoice && audioManifest.conjugationOmnivoice[item.id];
      if (entry && (!/^audio\/conjugation\/[A-Za-z0-9._-]+\.wav$/.test(entry.file || "") || !/^[a-f0-9]{64}$/.test(entry.sha256 || "") || !Number.isInteger(entry.bytes) || entry.bytes < 1 || !Number.isFinite(entry.durationSeconds))) {
        throw new Error(`Métadonnées audio invalides pour ${item.id}`);
      }
    });
  }

  function exportReviews() {
    const payload = {
      schemaVersion: 1,
      page: "conjugation-test.html",
      exportedAt: new Date().toISOString(),
      generation: manifest.generation,
      cellCount: manifest.cellCount,
      uniqueCount: manifest.uniqueCount,
      futurePrefix: manifest.futurePrefix,
      futurePrefixArabic: manifest.futurePrefixArabic,
      summary: progress.textContent,
      items: manifest.items.map(item => {
        const review = reviewFor(item.id);
        return {
          id: item.id,
          display: item.display,
          tts: item.tts,
          verb: item.verb,
          verbLabel: item.verbLabel,
          verbArabic: item.verbArabic,
          tense: item.tense,
          tenseLabel: item.tenseLabel,
          pronouns: item.pronouns,
          textStatus: item.textStatus,
          status: review.status,
          comment: review.comment,
          updatedAt: review.updatedAt,
          audio: (audioManifest.conjugationOmnivoice || {})[item.id] || null
        };
      })
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = element("a");
    link.href = url;
    link.download = "validation-conjugaison-omnivoice-arq.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    showToast("Export JSON créé.");
  }

  function resetReviews() {
    if (!window.confirm("Rétablir le bilan importé et effacer vos modifications locales ?")) return;
    reviews = {};
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      showToast("Le stockage local est indisponible.");
    }
    applyManifestValidation();
    records.forEach(updateRecord);
    updateSummary();
    showToast("Bilan importé restauré.");
  }

  async function fetchJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
  }

  async function init() {
    loadReviews();
    [filter, verbFilter, tenseFilter].forEach(control => control.addEventListener("change", updateSummary));
    search.addEventListener("input", updateSummary);
    exportButton.addEventListener("click", exportReviews);
    resetButton.addEventListener("click", resetReviews);
    try {
      [manifest, audioManifest] = await Promise.all([
        fetchJson("./data/conjugation-test.json"),
        fetchJson("./data/audio.json")
      ]);
      validateData();
      applyManifestValidation();
      renderGeneration();
      populateFilters();
      const entries = audioManifest.conjugationOmnivoice || {};
      records = manifest.items.map(item => createRecord(item, entries[item.id]));
      itemsRoot.replaceChildren(...records.map(record => record.article));
      itemsRoot.setAttribute("aria-busy", "false");
      [filter, verbFilter, tenseFilter, search, exportButton, resetButton].forEach(control => {
        control.disabled = false;
      });
      updateSummary();
    } catch (error) {
      itemsRoot.setAttribute("aria-busy", "false");
      itemsRoot.replaceChildren(element("p", "error", `Impossible de charger la page de test : ${error.message}`));
      progress.textContent = "Chargement impossible";
      console.error(error);
    }
  }

  init();
})();
