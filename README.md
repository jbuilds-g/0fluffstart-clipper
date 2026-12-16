# 0FluffStart Clipper

> [!NOTE]
> **Status: Experimental** — This extension is currently in early development and requires the `development` branch of `0FluffStart` until the next Chrome Web Store release.

A minimalist companion browser extension for **[0FluffStart](https://github.com/jbuilds-g/0FluffStart)** that lets you save the current tab directly to your dashboard or folders in one click.

## Features

- **Instant Page Capture**: Automatically fills in the active tab's title and URL (both editable before saving).
- **Flexible Routing**: Save links to your **Dashboard**, any **existing folder** (including nested folders), or **create a new folder** inline.
- **Live Dashboard Sync**: Saved links and folders appear immediately in open `0FluffStart` New Tab pages.
- **Adaptive Theme**: Clean, lightweight UI that automatically follows your browser's light or dark mode.
- **Privacy-First**: Uses only `activeTab` and `storage` permissions—no broad website access, no analytics, and no external servers.

## Requirements

- **[0FluffStart](https://github.com/jbuilds-g/0FluffStart)** installed and enabled (with the cross-extension background bridge).
- **Node.js** (only needed to run `scripts/build.js` for packaging Chrome/Firefox builds).

> [!NOTE]
> (Experimental / Pre-Release Testing):\*\* The current Chrome Web Store release of `0FluffStart` (`lgfflmhehhgomnkonfaljnfilangoebb`) does not include the background bridge yet. Until the next store update is published, load `0FluffStart` from its [`development` branch](https://github.com/jbuilds-g/0FluffStart/tree/development) as an unpacked extension to use `0FluffStart Clipper`.

## Building Chrome & Firefox Packages

1. Clone or download this repository:
   ```bash
   git clone [https://github.com/jbuilds-g/0fluffstart-clipper.git](https://github.com/jbuilds-g/0fluffstart-clipper.git)
   ```
2. Open the `0fluffstart-clipper` folder in VS Code.
3. Open the integrated terminal (`Ctrl+`` ` or **Terminal → New Terminal**) and run:
   ```bash
   node scripts/build.js
   ```

This generates:

- `dist/chrome/` and `0fluffstart-clipper-chrome-v<version>.zip`
- `dist/firefox/` and `0fluffstart-clipper-firefox-v<version>.zip`

## Installation & Testing (Unpacked)

### 1. Set up `0FluffStart` (`development` branch)

1. Clone or download the `development` branch of [0FluffStart](https://github.com/jbuilds-g/0FluffStart/tree/development).
2. Open the `0FluffStart` folder in VS Code, open the terminal, and run `node scripts/build.js`.
3. Load `0FluffStart` in your browser:
   - **Chrome**: Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist/chrome` (or the root folder). Copy the generated Extension ID.
   - **Firefox**: Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on...**, and select `dist/firefox/manifest.json`.

### 2. Install `0FluffStart Clipper`

1. Clone or download [0fluffstart-clipper](https://github.com/jbuilds-g/0fluffstart-clipper) (and run `node scripts/build.js` if you want `dist/` builds).
2. Load it in your browser:
   - **Chrome / Chromium**:
     1. Open `chrome://extensions` with **Developer mode** enabled.
     2. Click **Load unpacked** and select `0fluffstart-clipper/dist/chrome` (or the root `0fluffstart-clipper` folder).
     3. By default, the clipper targets `0FluffStart`'s Chrome Web Store ID (`lgfflmhehhgomnkonfaljnfilangoebb`). Since you are testing the unpacked `development` build, click the **⚙** button in the clipper popup, paste the Extension ID from step 1, and click **Apply**.
   - **Firefox**:
     1. Make sure you ran `node scripts/build.js` so `dist/firefox/manifest.json` is generated from `manifest.firefox.json`.
     2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on...**, and select `0fluffstart-clipper/dist/firefox/manifest.json`.
     3. Firefox automatically connects to `0fluffstart-v2@extension.local`.

## Project Structure

```text
0fluffstart-clipper/
├── css/
│   └── popup.css             # Self-contained light/dark popup styles
├── js/
│   └── popup.js              # Tab capture, folder tree, and cross-extension messaging
├── scripts/
│   └── build.js              # Packages Chrome & Firefox dist folders and release zips
├── manifest.json             # Chrome Manifest V3 configuration
├── manifest.firefox.json     # Firefox Manifest V3 configuration
├── popup.html                # Clipper popup UI
└── LICENSE
```

## How It Works

1. Opening the popup queries the active tab's title and URL via `tabs.query` (`activeTab`).
2. The clipper sends a `GET_STATE` message to `0FluffStart`'s background listener to fetch your current folder hierarchy.
3. Submitting the form sends `SAVE_LINK` back to `0FluffStart`, which validates the URL, creates a new folder if requested, and writes to `0FluffStart`'s `storage.local`.

## License

See [LICENSE](./LICENSE).
