(() => {
  "use strict";

  const STORAGE_KEY = "darjalingo-grammar-validation-v1";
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

  function formatBytes(bytes) {
    return `${(bytes / 1024).toFixed(1)} Ko`;
  }

  function formatDate(value) {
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
      ["Généré le", formatDate(generation.generatedAt)],
      ["Voix", generation.reference]
    ];
    rows.forEach(([label, value]) => {
      const wrapper = element("div");
      wrapper.append(element("dt", "", label), element("dd", "", value));
      root.append(wrapper);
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

  function updateSummary() {
    const counts = { pending: 0, valid: 0, audio: 0, text: 0 };
    records.forEach(record => {
      counts[reviewFor(record.item.id).status] += 1;
    });
    progress.textContent = `${counts.valid}/${records.length} validés · ${counts.audio} audio à régénérer · ${counts.text} texte(s) à corriger · ${counts.pending} à écouter`;
    applyFilter();
  }

  function applyFilter() {
    let visible = 0;
    records.forEach(record => {
      const review = reviewFor(record.item.id);
      const matches = filter.value === "all" || review.status === filter.value;
      record.article.hidden = !matches;
      if (matches) visible += 1;
    });
    empty.hidden = visible !== 0;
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
    article.dataset.textStatus = item.textStatus;
    article.dataset.reviewStatus = "pending";

    const header = element("div", "item-header");
    const badges = element("div", "badges");
    const reviewBadge = element("span", "badge status-pending", statusLabels.pending);
    const textBadgeClass = item.textStatus === "valid" ? "status-valid" : item.textStatus;
    badges.append(reviewBadge, element("span", `badge ${textBadgeClass}`, textStatusLabels[item.textStatus] || "Transcription OmniVoice"));
    header.append(element("h2", "section-name", item.section), badges);

    const translit = element("div", "translit", item.display);
    translit.lang = "fr";
    const french = element("p", "french", item.french);
    const arabic = element("div", "arabic", item.tts);
    arabic.dir = "rtl";
    arabic.lang = "ar-DZ";
    const note = element("p", `note ${item.textStatus}`, item.note);

    const audio = element("audio", "audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = `./${entry.file}`;
    audio.setAttribute("aria-label", `Écouter ${item.display}`);
    const audioMeta = element("p", "audio-meta", `${entry.durationSeconds.toFixed(2)} s · ${formatBytes(entry.bytes)} · SHA-256 ${entry.sha256.slice(0, 12)}…`);
    audio.addEventListener("error", () => {
      audioMeta.textContent = "Audio indisponible. Vérifiez que le dossier audio/grammar est déployé avec la page.";
      audioMeta.classList.add("error");
    });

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
    comment.placeholder = "Commentaire : prononciation, accent, texte, mot coupé…";
    comment.setAttribute("aria-label", `Commentaire pour ${item.display}`);
    comment.maxLength = 2000;
    validation.append(actions, comment);
    article.append(header, translit, french, arabic, note, audio, audioMeta, validation);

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
    if (!manifest || !Array.isArray(manifest.items) || !manifest.generation) throw new Error("Manifeste de test invalide");
    const ids = new Set();
    manifest.items.forEach(item => {
      if (!item.id || ids.has(item.id) || !item.display || !item.tts || !item.section) throw new Error("Exemple invalide");
      ids.add(item.id);
      const entry = audioManifest.grammarOmnivoice && audioManifest.grammarOmnivoice[item.id];
      if (!entry || !/^audio\/grammar\/[A-Za-z0-9._-]+\.wav$/.test(entry.file || "")) throw new Error(`Audio absent pour ${item.id}`);
      if (!/^[a-f0-9]{64}$/.test(entry.sha256 || "") || !Number.isInteger(entry.bytes) || entry.bytes < 1 || !Number.isFinite(entry.durationSeconds)) throw new Error(`Métadonnées audio invalides pour ${item.id}`);
    });
  }

  function exportReviews() {
    const payload = {
      schemaVersion: 1,
      page: "grammar-test.html",
      exportedAt: new Date().toISOString(),
      generation: manifest.generation,
      summary: progress.textContent,
      items: manifest.items.map(item => {
        const review = reviewFor(item.id);
        return {
          id: item.id,
          section: item.section,
          display: item.display,
          french: item.french,
          tts: item.tts,
          textStatus: item.textStatus,
          status: review.status,
          comment: review.comment,
          updatedAt: review.updatedAt,
          audio: audioManifest.grammarOmnivoice[item.id]
        };
      })
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const link = element("a");
    link.href = url;
    link.download = "validation-grammaire-omnivoice-arq.json";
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

  function applyManifestValidation() {
    manifest.items.forEach(item => {
      if (reviews[item.id] || !Object.prototype.hasOwnProperty.call(statusLabels, item.validationStatus)) return;
      reviews[item.id] = {
        status: item.validationStatus,
        comment: "",
        updatedAt: item.validatedAt || null
      };
    });
  }

  async function fetchJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return response.json();
  }

  async function init() {
    loadReviews();
    filter.addEventListener("change", applyFilter);
    exportButton.addEventListener("click", exportReviews);
    resetButton.addEventListener("click", resetReviews);
    try {
      [manifest, audioManifest] = await Promise.all([
        fetchJson("./data/grammar-test.json"),
        fetchJson("./data/audio.json")
      ]);
      validateData();
      applyManifestValidation();
      renderGeneration();
      records = manifest.items.map(item => createRecord(item, audioManifest.grammarOmnivoice[item.id]));
      itemsRoot.replaceChildren(...records.map(record => record.article));
      itemsRoot.setAttribute("aria-busy", "false");
      filter.disabled = false;
      exportButton.disabled = false;
      resetButton.disabled = false;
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
