const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createHash, createPublicKey } = require("node:crypto");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/popup.js"), "utf8");
const folders = [
  { id: "root", name: "Reading", parentId: null },
  { id: "nested", name: "<Nested>", parentId: "root" },
];
const existingLinks = [
  { name: "<Article>", url: "https://www.Example.com/Article/", parentId: "nested" },
  { name: "Second", url: "HTTPS://EXAMPLE.COM/Article", parentId: null },
  { name: "Home", url: "https://other.example/", parentId: null },
];
const warning = "Browser pages can't be saved directly. Enter a web URL to save instead.";
const lastFolderKey = "clipper_last_folder";

function element() {
  return {
    value: "",
    hidden: true,
    disabled: false,
    required: false,
    children: [],
    listeners: {},
    set textContent(value) {
      this.text = value;
      this.children = [];
    },
    get textContent() { return this.text; },
    set innerHTML(value) { throw new Error("Unexpected innerHTML assignment"); },
    appendChild(child) { this.children.push(child); },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setAttribute() {},
    focus() {},
  };
}

async function openPopup({
  firefox = false,
  storage = {},
  tabUrl = "https://unique.example/",
  state = { ok: true, folders, existingLinks },
  saveResponse = { ok: true },
  connectionFailure = false,
} = {}) {
  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  const messages = [];
  const writes = [];
  const runtime = {
    getURL: () => firefox ? "moz-extension://clipper/" : "chrome-extension://clipper/",
    sendMessage(id, message, callback) {
      assert.equal(typeof callback, firefox ? "undefined" : "function");
      messages.push({ id, message });
      if (connectionFailure) {
        if (firefox) return Promise.reject(new Error("No receiver"));
        runtime.lastError = { message: "No receiver" };
        callback(undefined);
        delete runtime.lastError;
        return;
      }
      const response = message.type === "GET_STATE" ? state : saveResponse;
      if (firefox) return Promise.resolve(response);
      callback(response);
    },
  };
  const ext = {
    runtime,
    tabs: { query: async () => [{ title: "Page", url: tabUrl }] },
    storage: { local: {
      get: async () => ({ ...storage }),
      set: async (values) => { writes.push(values); Object.assign(storage, values); },
    } },
  };
  vm.runInNewContext(source, {
    // Chromium may expose browser globally too; detection must use the URL.
    browser: ext,
    chrome: ext,
    document: { getElementById: get, createElement: element },
    URL,
    setTimeout: () => {},
    window: { close() {} },
  });
  await new Promise(setImmediate);
  const setUrl = (url) => {
    get("link-url").value = url;
    get("link-url").listeners.input();
  };
  const submit = () => get("clip-form").listeners.submit({ preventDefault() {} });
  return { get, messages, writes, setUrl, submit };
}

test("required popup functions are declared exactly once", () => {
  for (const name of ["populateFolders", "sendToMain", "syncFromMain", "updateUrlNotice"]) {
    assert.equal((source.match(new RegExp(`\\bfunction\\s+${name}\\s*\\(`, "g")) || []).length, 1);
  }
  assert.doesNotMatch(source, /updateDuplicateNotice/);
});

for (const firefox of [false, true]) {
  const browser = firefox ? "Firefox" : "Chromium";
  test(`${browser}: messaging, duplicate notices, and restricted URLs`, async () => {
    const { get, messages, setUrl, submit } = await openPopup({
      firefox,
      storage: { [lastFolderKey]: "nested" },
      tabUrl: "HTTPS://WWW.EXAMPLE.COM/Article///",
    });
    const status = get("status-banner");
    const save = get("save-btn");
    assert.equal(messages[0].id, firefox ? "0fluffstart-v2@extension.local" : "lgfflmhehhgomnkonfaljnfilangoebb");
    assert.equal(messages[0].message.type, "GET_STATE");
    assert.equal(get("folder-select").value, "nested");
    assert.deepEqual(get("folder-select").children.map((option) => option.textContent),
      ["Dashboard", "Reading", "— <Nested>", "+ New folder..."]);
    assert.equal(status.textContent, 'Already exists as "<Article>" in <Nested> (+1 more).');
    assert.equal(save.textContent, "Already Exists");
    assert.equal(save.disabled, true);
    await submit();
    assert.equal(messages.length, 1);
    setUrl("https://www.other.example");
    assert.equal(status.textContent, 'Already exists as "Home" in Dashboard.');
    for (const url of [
      "chrome://settings", "edge://settings", "brave://settings", "opera://settings",
      "vivaldi://settings", "about:config", "chrome-extension://id/popup.html",
      "moz-extension://id/popup.html", "view-source:https://example.com", "devtools://devtools/",
      "https://chrome.google.com/webstore", "https://chrome.google.com/webstore/detail",
      "https://chromewebstore.google.com/detail", "https://addons.mozilla.org/en-US/",
      "HTTPS://WWW.ADDONS.MOZILLA.ORG/", "chromewebstore.google.com/",
    ]) {
      setUrl(url);
      assert.equal(status.textContent, warning, url);
      assert.equal(save.disabled, true, url);
      assert.equal(save.textContent, "Save Quick Link", url);
      await submit();
      assert.equal(messages.length, 1, url);
    }
    for (const url of [
      "https://example.com/article", "http://example.com/Article",
      "https://addons.mozilla.org.example.com/", "https://chrome.google.com/webstore-help",
    ]) {
      setUrl(url);
      assert.equal(status.hidden, true, url);
      assert.equal(save.disabled, false, url);
      assert.equal(save.textContent, "Save Quick Link", url);
    }
    // Revalidate even if a programmatic submission bypasses the input listener.
    get("link-url").value = "about:config";
    await submit();
    assert.equal(messages.length, 1);
    assert.equal(status.textContent, warning);
  });

  test(`${browser}: existing, deleted, and newly created destinations`, async () => {
    const existing = await openPopup({ firefox, storage: { [lastFolderKey]: "nested" } });
    await existing.submit();
    assert.equal(existing.messages[1].message.payload.parentId, "nested");
    assert.equal(existing.writes[0][lastFolderKey], "nested");
    await existing.submit();
    assert.equal(existing.messages.length, 2);

    const deleted = await openPopup({ firefox, storage: { [lastFolderKey]: "deleted" } });
    assert.equal(deleted.get("folder-select").value, "");
    await deleted.submit();
    assert.equal(deleted.messages[1].message.payload.parentId, null);
    assert.equal(deleted.writes[0][lastFolderKey], "");

    const created = await openPopup({ firefox, saveResponse: { ok: true, createdFolder: { id: "new" } } });
    created.get("folder-select").value = "__new_folder__";
    created.get("new-folder-name").value = "New folder";
    await created.submit();
    assert.equal(created.messages[1].message.payload.newFolderName, "New folder");
    assert.equal(created.writes[0][lastFolderKey], "new");
  });

  test(`${browser}: failed connection and failed save remain safe`, async () => {
    const disconnected = await openPopup({ firefox, connectionFailure: true });
    assert.match(disconnected.get("status-banner").textContent, /No receiver/);
    disconnected.setUrl("https://different.example");
    assert.equal(disconnected.get("save-btn").disabled, true);
    await disconnected.submit();
    assert.equal(disconnected.messages.length, 1);

    const failed = await openPopup({ firefox, saveResponse: { ok: false, error: "Save failed" } });
    await failed.submit();
    assert.equal(failed.get("status-banner").textContent, "Save failed");
    assert.equal(failed.get("save-btn").disabled, false);
    assert.equal(failed.writes.length, 0);
  });
}

test("both manifests use minimal MV3 permissions, shortcut, and icons", () => {
  for (const file of ["manifest.json", "manifest.firefox.json"]) {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", file), "utf8"));
    assert.equal(manifest.manifest_version, 3);
    assert.deepEqual(manifest.permissions, ["activeTab", "storage"]);
    assert.equal(manifest.commands._execute_action.suggested_key.default, "Alt+Shift+S");
    for (const icons of [manifest.icons, manifest.action.default_icon]) {
      assert.ok(Object.keys(icons).length);
      assert.ok(Object.values(icons).every((icon) => icon === "icon.png"));
    }
    if (file === "manifest.firefox.json") {
      assert.equal(manifest.browser_specific_settings.gecko.id, "0fluffstart-clipper@extension.local");
      assert.deepEqual(
        manifest.browser_specific_settings.gecko.data_collection_permissions,
        { required: ["none"] },
      );
    }
  }
});

test("Chromium public key preserves the authorized Clipper extension ID", () => {
  const chrome = JSON.parse(fs.readFileSync(path.join(__dirname, "../manifest.json"), "utf8"));
  const firefox = JSON.parse(fs.readFileSync(path.join(__dirname, "../manifest.firefox.json"), "utf8"));
  const der = Buffer.from(chrome.key, "base64");
  assert.equal(createPublicKey({ key: der, format: "der", type: "spki" }).asymmetricKeyType, "rsa");
  const id = createHash("sha256")
    .update(der)
    .digest("hex")
    .slice(0, 32)
    .replace(/[0-9a-f]/g, (digit) => "abcdefghijklmnop"[parseInt(digit, 16)]);
  assert.equal(id, "mdbaflkjkgdbhpcgfdndlpihgmikmdlm");
  assert.equal(Object.hasOwn(firefox, "key"), false);
});
