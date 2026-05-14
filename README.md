# Player Only Mode

Player Only Mode is a small Chrome extension for `https://v2.streameast.ga/*` that turns a busy page layout into a clean video player view in your local browser.

The extension adds a popup button for **Enable Player Only** and **Disable Player Only**. When enabled, it hides chat, hides sidebar panels, removes page clutter, centers the detected player, and uses a black background for a cleaner viewing layout.

## Before And After Purpose

Before: the page can include navigation, server selector rows, premium message rows, chat placeholders, sidebars, floating controls, and other page elements around the embedded player.

After: the local page layout is simplified into a clean video player area with the player centered and allowed to use the browser window more effectively.

## Features

- Chrome Manifest V3 local browser extension.
- Runs only on `https://v2.streameast.ga/*`.
- One-click player only mode from the extension popup.
- Reversible toggle that restores the original page without refreshing.
- Detects the main player generically by scoring visible `video`, `iframe`, `embed`, and `object` elements by size, area, screen position, and media-player signals.
- Preserves the best player parent container, then hides non-player siblings and page layout clutter around it.
- Keeps the real player wrapper visible while hiding chat, sidebar columns, server selector rows, premium message rows, mobile alternate stream containers, and other surrounding page clutter.
- Uses a `MutationObserver` to keep newly inserted clutter hidden while Player Only Mode is enabled.
- Simple, readable source files with comments explaining the main logic.

## Screenshots

Screenshots are not included yet.

To add them later:

1. Create a before screenshot showing the normal page layout.
2. Create an after screenshot showing Player Only Mode enabled.
3. Save them in [`screenshots/`](screenshots/).
4. Add Markdown image links here, for example:

```md
![Before Player Only Mode](screenshots/before.png)
![After Player Only Mode](screenshots/after.png)
```

## Installation

This extension is intended for local installation with Chrome's **Load unpacked** feature.

1. Download or clone this repository.
2. Open Chrome.
3. Go to `chrome://extensions`.
4. Turn on **Developer mode** in the top-right corner.
5. Click **Load unpacked**.
6. Select the repository folder containing `manifest.json`.
7. Optional: pin **Player Only Mode** from the Chrome extensions menu.

## Usage

1. Visit a page under `https://v2.streameast.ga/`.
2. Click the **Player Only Mode** extension icon.
3. Click **Enable Player Only**.
4. Click the extension icon again and choose **Disable Player Only** to restore the original page layout.

## Troubleshooting

- **The popup says the page is not supported:** make sure the active tab starts with `https://v2.streameast.ga/`.
- **The button cannot talk to the page:** reload the tab, then open the extension popup again.
- **No player is detected:** wait until the embedded player has loaded, then click **Enable Player Only** again.
- **Chat or sidebar space is still visible:** reload the extension from `chrome://extensions`, refresh the page, and try again. The page may have changed its DOM structure.
- **The layout looks wrong after a site update:** selectors or detection scoring in `content.js` may need to be updated.

## Browser Support

- Supported: Google Chrome and Chromium-based browsers that support Manifest V3 local extensions.
- Not tested: Firefox, Safari, and non-Chromium extension environments.

## Project Structure

```text
.
├── manifest.json       # Chrome Manifest V3 configuration
├── popup.html          # Extension popup markup and local styles
├── popup.js            # Popup toggle logic
├── content.js          # Player detection, cleanup, restore, and observer logic
├── styles.css          # Player-only page layout styles
├── screenshots/        # Placeholder folder for before/after screenshots
├── CHANGELOG.md        # Release notes
├── CONTRIBUTING.md     # Contribution guidance
├── SECURITY.md         # Security reporting guidance
└── LICENSE             # MIT License
```

## Privacy

Player Only Mode does not collect analytics, does not send browsing data to a remote server, and does not store personal data. It runs as a local browser extension on matching `v2.streameast.ga` pages and changes the page layout in your browser.

## Disclaimer

This extension only changes the local page layout in your browser. It does not host, provide, distribute, bypass, unlock, improve access to, or modify any streaming content. It is not affiliated with StreamEast or any streaming provider.

Use this project responsibly and follow the laws and terms that apply in your location.
