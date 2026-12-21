# 0FluffStart Clipper

A minimalist companion browser extension for [0FluffStart](https://github.com/jbuilds-g/0FluffStart) that lets you save the current tab directly to your dashboard or folders.

## Features

- **Instant Page Capture:** Automatically fills in the current tab's title and URL, both editable before saving.
- **Flexible Destinations:** Save links to the Dashboard, existing folders (including nested folders), or create a new folder.
- **Remembered Destination:** Automatically selects the last used folder if it still exists.
- **Duplicate Detection:** Detects existing Quick Links even when URL capitalization, leading `www.`, or trailing slashes differ.
- **Restricted Page Protection:** Prevents saving unsupported browser and extension-store pages.
- **Live Dashboard Sync:** Saved links and folders appear in open 0FluffStart tabs.
- **Keyboard Shortcut:** Open Clipper with `Alt+Shift+S`.
- **Adaptive Theme:** Follows the browser's light or dark appearance.
- **Privacy-First:** Only requests `activeTab` and `storage`; no telemetry, accounts, or external servers.

## Requirements

- [0FluffStart v6.8.0 or later](https://github.com/jbuilds-g/0FluffStart/releases) installed and enabled as a browser extension in the same browser.
- Firefox or a supported Chromium-based browser.
- Node.js is only required when building from source.

> [!IMPORTANT]
> Clipper works with the 0FluffStart browser extension, not the standalone website/PWA. Chrome users need the v6.8.0 update before using Clipper.

## Installation

### Firefox

1. Install or update [0FluffStart from Firefox Add-ons](https://addons.mozilla.org/addon/0flufstart/) to v6.8.0 or later.
2. Install 0FluffStart Clipper from Firefox Add-ons when available, or install a signed Clipper XPI from the [GitHub releases](https://github.com/jbuilds-g/0fluffstart-clipper/releases) if one is provided.
3. Open Clipper using its toolbar button or `Alt+Shift+S`.

### Chromium (Chrome, Edge, Brave)

1. Install or update [0FluffStart from the Chrome Web Store](https://chromewebstore.google.com/detail/lgfflmhehhgomnkonfaljnfilangoebb) to v6.8.0 or later.
2. Install [0FluffStart Clipper](https://chromewebstore.google.com/detail/mdbaflkjkgdbhpcgfdndlpihgmikmdlm) from the Chrome Web Store when available.
3. Open Clipper using its toolbar button or `Alt+Shift+S`.

### Usage

1. Navigate to a webpage and open Clipper.
2. Review or edit the automatically populated name and URL.
3. Choose the Dashboard, an existing folder, or create a new folder.
4. Select **Save Quick Link**.

The popup remembers your last destination and warns if a link already exists. The main extension's official ID is selected automatically; the gear button can be used to configure a different target ID for testing.

## Building Chrome & Firefox Packages

Clone the repository and run the build script:

```bash
git clone https://github.com/jbuilds-g/0fluffstart-clipper.git
cd 0fluffstart-clipper
node scripts/build.js
```

The script generates:

- `dist/chrome/` and `0fluffstart-clipper-chrome-v1.0.0.zip`
- `dist/firefox/` and `0fluffstart-clipper-firefox-v1.0.0.zip`

### Unpacked Testing

- **Firefox:** Open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on...**, and choose `dist/firefox/manifest.json`.
- **Chromium:** Extract the Chromium ZIP from GitHub or build from source. Open `chrome://extensions`, enable Developer mode, and select **Load unpacked** → the extracted folder (or `dist/chrome` when building from source). The included Chrome Web Store public key keeps the Clipper ID fixed at `mdbaflkjkgdbhpcgfdndlpihgmikmdlm`, which 0FluffStart v6.8.0 authorizes.
- If 0FluffStart itself is installed unpacked, copy its extension ID from the extensions page, open Clipper's gear settings, enter that ID, and select **Apply**. If an older unpacked Clipper with a different ID is installed, remove it and load the updated package first.

Run the dependency-free popup regression tests with:

```bash
node --test scripts/test-popup.js
```

## Privacy

Clipper only reads the active tab when invoked. It requests folder and existing link information to display destinations and detect duplicates, and saves the selected link through local extension messaging. It retains only the target extension ID and last destination folder in local storage.

See [PRIVACY.md](./PRIVACY.md) for details.

## License

See [LICENSE](./LICENSE).
