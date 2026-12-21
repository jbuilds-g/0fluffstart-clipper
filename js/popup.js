const ext = globalThis.browser ?? globalThis.chrome;
const IS_FIREFOX = ext.runtime.getURL("").startsWith("moz-extension://");

const DEFAULT_MAIN_ID = IS_FIREFOX
  ? "0fluffstart-v2@extension.local"
  : "lgfflmhehhgomnkonfaljnfilangoebb";

const TARGET_ID_STORAGE_KEY = "clipper_target_id";
const LAST_FOLDER_STORAGE_KEY = "clipper_last_folder";
const RESTRICTED_PROTOCOL =
  /^(?:chrome|edge|brave|opera|vivaldi|chrome-extension|moz-extension|about|view-source|devtools):/i;
const RESTRICTED_URL_WARNING =
  "Browser pages can't be saved directly. Enter a web URL to save instead.";
const NEW_FOLDER_SENTINEL = "__new_folder__";

const els = {
  form: document.getElementById("clip-form"),
  nameInput: document.getElementById("link-name"),
  urlInput: document.getElementById("link-url"),
  folderSelect: document.getElementById("folder-select"),
  newFolderWrap: document.getElementById("new-folder-wrap"),
  newFolderInput: document.getElementById("new-folder-name"),
  saveBtn: document.getElementById("save-btn"),
  status: document.getElementById("status-banner"),
  toggleSettingsBtn: document.getElementById("toggle-settings-btn"),
  settingsPanel: document.getElementById("settings-panel"),
  targetIdInput: document.getElementById("target-id-input"),
  saveTargetIdBtn: document.getElementById("save-target-id-btn"),
};

let activeTargetId = DEFAULT_MAIN_ID;
let existingLinks = [];
let folderNameById = new Map();
let isConnected = false;
let connectionError = "";
let isSaving = false;
let lastFolderId = "";

function showStatus(message, type = "info") {
  els.status.textContent = message;
  els.status.className = `status-banner ${type}`;
  els.status.hidden = false;
}

function clearStatus() {
  els.status.hidden = true;
  els.status.textContent = "";
}

function normalizeUrlForCompare(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const withScheme = /^[a-z0-9+-.]+:/i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    const host = parsed.host.toLowerCase().replace(/^www\./, "");
    const pathname =
      parsed.pathname.length > 1
        ? parsed.pathname.replace(/\/+$/, "")
        : parsed.pathname === "/"
          ? ""
          : parsed.pathname;
    return `${parsed.protocol.toLowerCase()}//${host}${pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, "");
  }
}

function isRestrictedUrl(raw) {
  const trimmed = raw.trim();
  if (RESTRICTED_PROTOCOL.test(trimmed)) {
    return true;
  }

  try {
    const withScheme = /^[a-z0-9+-.]+:/i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    const host = parsed.hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .replace(/\.$/, "");
    const pathname = parsed.pathname.toLowerCase();
    return (
      RESTRICTED_PROTOCOL.test(parsed.protocol) ||
      host === "chromewebstore.google.com" ||
      host === "addons.mozilla.org" ||
      (host === "chrome.google.com" &&
        (pathname === "/webstore" || pathname.startsWith("/webstore/")))
    );
  } catch {
    return false;
  }
}

function updateUrlNotice() {
  if (isSaving) return false;

  els.saveBtn.textContent = "Save Quick Link";
  if (isRestrictedUrl(els.urlInput.value)) {
    showStatus(RESTRICTED_URL_WARNING, "warning");
    els.saveBtn.disabled = true;
    return false;
  }

  if (!isConnected) {
    els.saveBtn.disabled = true;
    if (connectionError) showStatus(connectionError, "error");
    else clearStatus();
    return false;
  }

  const candidate = normalizeUrlForCompare(els.urlInput.value);
  const matches = candidate
    ? existingLinks.filter(
        (item) => normalizeUrlForCompare(item.url) === candidate,
      )
    : [];

  if (matches.length === 0) {
    clearStatus();
    els.saveBtn.disabled = false;
    return true;
  }

  const first = matches[0];
  const location = first.parentId
    ? folderNameById.get(first.parentId) || "a folder"
    : "Dashboard";
  const extra = matches.length > 1 ? ` (+${matches.length - 1} more)` : "";
  showStatus(
    `Already exists as "${first.name}" in ${location}${extra}.`,
    "warning",
  );
  els.saveBtn.disabled = true;
  els.saveBtn.textContent = "Already Exists";
  return false;
}

function populateFolders(folders) {
  els.folderSelect.textContent = "";

  const dashboardOption = document.createElement("option");
  dashboardOption.value = "";
  dashboardOption.textContent = "Dashboard";
  els.folderSelect.appendChild(dashboardOption);

  const byParent = new Map();
  const folderIds = new Set(folders.map((f) => f.id));

  for (const folder of folders) {
    const parent =
      folder.parentId && folderIds.has(folder.parentId)
        ? folder.parentId
        : null;
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent).push(folder);
  }

  function appendBranch(parentId, depth) {
    const children = byParent.get(parentId) || [];
    for (const folder of children) {
      const opt = document.createElement("option");
      opt.value = folder.id;
      const prefix = depth > 0 ? `${"— ".repeat(depth)}` : "";
      opt.textContent = `${prefix}${folder.name}`;
      els.folderSelect.appendChild(opt);
      appendBranch(folder.id, depth + 1);
    }
  }

  appendBranch(null, 0);

  const newFolderOption = document.createElement("option");
  newFolderOption.value = NEW_FOLDER_SENTINEL;
  newFolderOption.textContent = "+ New folder...";
  els.folderSelect.appendChild(newFolderOption);

  els.folderSelect.value = folderIds.has(lastFolderId) ? lastFolderId : "";
  els.newFolderWrap.hidden = true;
  els.newFolderInput.required = false;
}

function sendToMain(message) {
  if (IS_FIREFOX) {
    return ext.runtime.sendMessage(activeTargetId, message);
  }
  return new Promise((resolve, reject) => {
    try {
      ext.runtime.sendMessage(activeTargetId, message, (response) => {
        const err = ext.runtime.lastError;
        if (err) {
          reject(new Error(err.message));
          return;
        }
        resolve(response);
      });
    } catch (err) {
      reject(err);
    }
  });
}

async function syncFromMain() {
  isConnected = false;
  connectionError = "";
  updateUrlNotice();
  try {
    const response = await sendToMain({ type: "GET_STATE" });
    if (!response?.ok) {
      throw new Error(response?.error || "Could not read 0FluffStart state.");
    }
    const folders = response.folders || [];
    folderNameById = new Map(folders.map((f) => [f.id, f.name]));
    existingLinks = Array.isArray(response.existingLinks)
      ? response.existingLinks
      : [];
    populateFolders(folders);
    isConnected = true;
    updateUrlNotice();
  } catch (err) {
    const detail = err?.message ? ` (${err.message})` : "";
    connectionError = `Could not connect to 0FluffStart. Ensure it is installed and check the Extension ID in ⚙.${detail}`;
    updateUrlNotice();
  }
}

async function init() {
  els.saveBtn.disabled = true;
  const stored = await ext.storage.local.get([
    TARGET_ID_STORAGE_KEY,
    LAST_FOLDER_STORAGE_KEY,
  ]);
  if (typeof stored?.[LAST_FOLDER_STORAGE_KEY] === "string") {
    lastFolderId = stored[LAST_FOLDER_STORAGE_KEY];
  }
  if (
    typeof stored?.[TARGET_ID_STORAGE_KEY] === "string" &&
    stored[TARGET_ID_STORAGE_KEY].trim()
  ) {
    activeTargetId = stored[TARGET_ID_STORAGE_KEY].trim();
  }
  els.targetIdInput.value = activeTargetId;

  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    els.nameInput.value = tab.title || "";
    els.urlInput.value = tab.url || "";
  }

  await syncFromMain();
}

els.urlInput.addEventListener("input", updateUrlNotice);

els.folderSelect.addEventListener("change", () => {
  const isCreating = els.folderSelect.value === NEW_FOLDER_SENTINEL;
  els.newFolderWrap.hidden = !isCreating;
  els.newFolderInput.required = isCreating;
  if (isCreating) {
    els.newFolderInput.focus();
  }
});

els.toggleSettingsBtn.addEventListener("click", () => {
  const nextHidden = !els.settingsPanel.hidden;
  els.settingsPanel.hidden = nextHidden;
  els.toggleSettingsBtn.setAttribute("aria-expanded", String(!nextHidden));
});

els.saveTargetIdBtn.addEventListener("click", async () => {
  const nextId = els.targetIdInput.value.trim() || DEFAULT_MAIN_ID;
  activeTargetId = nextId;
  els.targetIdInput.value = nextId;
  await ext.storage.local.set({ [TARGET_ID_STORAGE_KEY]: nextId });
  els.settingsPanel.hidden = true;
  els.toggleSettingsBtn.setAttribute("aria-expanded", "false");
  await syncFromMain();
});

els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!updateUrlNotice()) return;

  const isCreatingFolder = els.folderSelect.value === NEW_FOLDER_SENTINEL;
  const newFolderName = isCreatingFolder ? els.newFolderInput.value.trim() : "";

  if (isCreatingFolder && !newFolderName) {
    showStatus("Enter a name for the new folder.", "error");
    els.newFolderInput.focus();
    return;
  }

  const parentId = isCreatingFolder ? null : els.folderSelect.value || null;
  isSaving = true;
  els.saveBtn.disabled = true;
  try {
    const response = await sendToMain({
      type: "SAVE_LINK",
      payload: {
        name: els.nameInput.value.trim(),
        url: els.urlInput.value.trim(),
        parentId,
        newFolderName,
      },
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Failed to save link.");
    }

    lastFolderId = response.createdFolder?.id ?? parentId ?? "";
    try {
      await ext.storage.local.set({ [LAST_FOLDER_STORAGE_KEY]: lastFolderId });
      showStatus("Saved to 0FluffStart.", "success");
    } catch {
      showStatus(
        "Saved to 0FluffStart, but could not remember the destination.",
        "success",
      );
    }
    setTimeout(() => window.close(), 650);
  } catch (err) {
    isSaving = false;
    if (updateUrlNotice()) {
      showStatus(err?.message || "Failed to save link.", "error");
    }
  }
});

init();
