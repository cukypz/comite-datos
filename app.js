// ============================================================
// CONFIGURACIÓN — Pega aquí la URL de tu Google Apps Script
// ============================================================
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyjUsZUjRDJ-OUbv9gn9KcxDtXFEBV7oYrnZzixFsjiTW6yfSOfgsthfX5TFwVMo-hy/exec";
// ============================================================

const form = document.getElementById("doc-form");
const submitBtn = document.getElementById("submit-btn");
const formMessage = document.getElementById("form-message");
const docsList = document.getElementById("docs-list");
const loadingEl = document.getElementById("loading");
const noResults = document.getElementById("no-results");
const docCount = document.getElementById("doc-count");
const searchInput = document.getElementById("search");
const sortDate = document.getElementById("sort-date");
const filterTagsContainer = document.getElementById("filter-tags");

filterTagsContainer.addEventListener("click", (e) => {
  if (e.target.classList.contains("tag-chip")) {
    e.target.classList.toggle("active");
    applyFilters();
  }
});

let allDocs = [];

// --- Tags ---
const tagsContainer = document.getElementById("tags-container");
const newTagInput = document.getElementById("new-tag-input");
const addTagBtn = document.getElementById("add-tag-btn");

tagsContainer.addEventListener("click", (e) => {
  if (e.target.classList.contains("tag-chip")) {
    e.target.classList.toggle("active");
  }
});

addTagBtn.addEventListener("click", addCustomTag);
newTagInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); addCustomTag(); }
});

function addCustomTag() {
  const value = newTagInput.value.trim();
  if (!value) return;
  const existing = [...tagsContainer.querySelectorAll(".tag-chip")].some(
    (chip) => chip.dataset.tag.toLowerCase() === value.toLowerCase()
  );
  if (existing) { newTagInput.value = ""; return; }
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "tag-chip active";
  chip.dataset.tag = value;
  chip.textContent = value;
  tagsContainer.appendChild(chip);
  newTagInput.value = "";
}

function getSelectedTags() {
  return [...tagsContainer.querySelectorAll(".tag-chip.active")]
    .map((chip) => chip.dataset.tag)
    .join(",");
}

function clearTags() {
  tagsContainer.querySelectorAll(".tag-chip").forEach((chip) => chip.classList.remove("active"));
  // Remove custom tags (keep only predefined)
  const predefined = ["Datos", "Analitica", "Estrategia", "Infra", "CRM", "App", "Portal"];
  tagsContainer.querySelectorAll(".tag-chip").forEach((chip) => {
    if (!predefined.includes(chip.dataset.tag)) chip.remove();
  });
}

// --- Cargar documentos al iniciar ---
document.addEventListener("DOMContentLoaded", loadDocs);

async function loadDocs() {
  loadingEl.classList.remove("hidden");
  docsList.innerHTML = "";
  noResults.classList.add("hidden");

  try {
    const res = await fetch(APPS_SCRIPT_URL);
    const data = await res.json();
    allDocs = data.documents || [];
    allDocs.sort((a, b) => new Date(b.date) - new Date(a.date));
    renderDocs(allDocs);
  } catch (err) {
    loadingEl.textContent = "Error al cargar documentos. Verifica la configuración.";
    console.error(err);
  }
}

// --- Renderizar lista ---
function renderDocs(docs) {
  loadingEl.classList.add("hidden");
  docsList.innerHTML = "";

  if (docs.length === 0) {
    noResults.classList.remove("hidden");
    docCount.textContent = "";
    return;
  }

  noResults.classList.add("hidden");
  docCount.textContent = `(${docs.length})`;

  docs.forEach((doc) => {
    const card = document.createElement("div");
    card.className = "doc-card";

    const badgeClassMap = {
      PPT: "badge-ppt",
      Doc: "badge-doc",
      Sheet: "badge-sheet",
      PDF: "badge-pdf",
      Otro: "badge-otro",
    };
    const badgeClass = badgeClassMap[doc.type] || "badge-otro";

    const parsedDate = new Date(doc.date);
    const dateFormatted = isNaN(parsedDate)
      ? doc.date
      : parsedDate.toLocaleDateString("es-ES", {
          year: "numeric",
          month: "short",
          day: "numeric",
        });

    const tagsHtml = (doc.tags || "")
      .split(",")
      .filter((t) => t.trim())
      .map((t) => `<span class="badge badge-tag">${escapeHtml(t.trim())}</span>`)
      .join("");

    card.innerHTML = `
      <div class="doc-info">
        <div class="doc-title">${escapeHtml(doc.title)}</div>
        <div class="doc-meta">
          <span class="badge ${badgeClass}">${escapeHtml(doc.type)}</span>
          <span>${dateFormatted}</span>
          <span>${escapeHtml(doc.author)}</span>
        </div>
        ${tagsHtml ? `<div class="doc-tags">${tagsHtml}</div>` : ""}
      </div>
      <a href="${escapeHtml(doc.link)}" target="_blank" rel="noopener" class="doc-link">Abrir</a>
    `;

    docsList.appendChild(card);
  });
}

// --- Filtrar y buscar ---
searchInput.addEventListener("input", applyFilters);
sortDate.addEventListener("change", applyFilters);

function applyFilters() {
  const query = searchInput.value.toLowerCase().trim();
  const sort = sortDate.value;
  const activeTags = [...filterTagsContainer.querySelectorAll(".tag-chip.active")].map(
    (c) => c.dataset.tag.toLowerCase()
  );

  const filtered = allDocs.filter((doc) => {
    const matchesSearch =
      !query ||
      doc.title.toLowerCase().includes(query) ||
      doc.author.toLowerCase().includes(query) ||
      (doc.tags && doc.tags.toLowerCase().includes(query));
    const docTags = (doc.tags || "").toLowerCase().split(",").map((t) => t.trim());
    const matchesTags =
      activeTags.length === 0 || activeTags.every((t) => docTags.includes(t));
    return matchesSearch && matchesTags;
  });

  filtered.sort((a, b) => {
    const da = new Date(a.date);
    const db = new Date(b.date);
    return sort === "asc" ? da - db : db - da;
  });

  renderDocs(filtered);
}

// --- Enviar formulario via GET (más confiable con Apps Script) ---
form.addEventListener("submit", (e) => {
  e.preventDefault();

  submitBtn.disabled = true;
  submitBtn.textContent = "Guardando...";
  showMessage("", "");

  const fields = {
    action: "add",
    title: document.getElementById("title").value.trim(),
    type: document.getElementById("type").value,
    link: document.getElementById("link").value.trim(),
    date: document.getElementById("date").value,
    author: document.getElementById("author").value.trim(),
    tags: getSelectedTags(),
  };

  const params = new URLSearchParams(fields);
  const url = APPS_SCRIPT_URL + "?" + params.toString();

  // Usar una imagen para hacer el request GET (evita CORS)
  const img = new Image();
  img.onload = img.onerror = () => {
    showMessage("Documento guardado correctamente.", "success");
    form.reset();
    clearTags();
    submitBtn.disabled = false;
    submitBtn.textContent = "Guardar documento";
    setTimeout(loadDocs, 2000);
  };
  img.src = url;
});

// --- Utilidades ---
function showMessage(text, type) {
  if (!text) {
    formMessage.classList.add("hidden");
    return;
  }
  formMessage.textContent = text;
  formMessage.className = `message ${type}`;
  formMessage.classList.remove("hidden");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
