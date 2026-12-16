# 0FluffStart Clipper

A minimalist companion browser extension for **[0FluffStart](https://github.com/jbuilds-g/0FluffStart)** that lets you save the current tab directly to your dashboard or folders in one click.

## Features

- **Instant Page Capture**: Automatically fills in the active tab's title and URL (both editable before saving).
- **Flexible Routing**: Save links to your **Dashboard**, any **existing folder** (including nested folders), or **create a new folder** inline.
- **Live Dashboard Sync**: Saved links and folders appear immediately in open `0FluffStart` New Tab pages.
- **Adaptive Theme**: Clean, lightweight UI that automatically follows your browser's light or dark mode.
- **Privacy-First**: Uses only `activeTab` and `storage` permissions—no broad website access, no analytics, and no external servers.

## Requirements

- **[0FluffStart](https://github.com/jbuilds-g/0FluffStart)** installed and enabled (with the cross-extension background bridge).

## Installation (Unpacked / Development)

### Chrome / Chromium

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the `0fluffstart-clipper` folder.
3. By default, the clipper targets `0FluffStart`'s Chrome Web Store ID (`lgfflmhehhgomnkonfaljnfilangoebb`).
   - If you are testing a local unpacked build of `0FluffStart`, click the **⚙** button in the clipper popup and paste your local `0FluffStart` Extension ID.

### Firefox

1. Copy `manifest.firefox.json` to `manifest.json` (or package a Firefox build).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...** and select `manifest.json`.
4. Firefox automatically connects to `0fluffstart-v2@extension.local`.

## Project Structure

```text
0fluffstart-clipper/
├── css/
│   └── popup.css             # Self-contained light/dark popup styles
├── js/
│   └── popup.js              # Tab capture, folder tree, and cross-extension messaging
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
