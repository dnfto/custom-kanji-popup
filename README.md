# Kanji Popup

An Obsidian plugin for studying Japanese kanji on desktop and mobile.

- Long-press a kanji in Reading View or Live Preview (hold the mouse on desktop). Normal clicks and scrolling remain unchanged.
- Fixed-size popup with writing / stroke-order animation, related components, and vocabulary with readings, definitions and examples.
- Korean, English and Japanese interfaces; independent example scrolling with progressive loading.
- Public dictionary data is supplied automatically and cached locally on the first use of each shard. A **complete offline ZIP** is also available. No dictionary acquisition or API key is required from the user.
- An optional local personal dataset takes priority, without uploading it. Local custom kanji and component images can be displayed in expandable sections. The public dataset never contains personal images.

## Installation

Download the [complete offline plugin ZIP](https://github.com/dnfto/obsidian-kanji-popup/releases/download/data-20261208/kanji-popup-2.0.0.zip) from the public data release and extract its `kanji-popup/` directory into the vault's `.obsidian/plugins/` folder, then enable Kanji Popup. This includes the public dictionary for offline use.

The standalone `main.js`, `manifest.json` and `styles.css` files also work: missing public dictionary shards are downloaded from this repository on demand and checksum-verified. Existing local personal data and practice settings are preserved by updates.

## Migrating an existing installation

Disable the previous installation before installing this release. Copy its local `dataset/`, `data.json`, `image-overrides.json`, `images/`, and `public-data/` (when present) into the new `kanji-popup/` folder to keep personal data, settings and cached dictionaries. Enable only Kanji Popup.

## Optional local customization

The public metadata contains an empty `image: []` field on every character. Values may be strings or arrays of relative image paths from the plugin directory. For convenience, put images in `images/` and create `image-overrides.json` alongside `manifest.json`:

```json
{
  "漢": ["images/漢.png"],
  "字": []
}
```

This override is never sent to the public data service. Reload the plugin after changing the file. Local raster images are supported; external URLs and paths outside the plugin directory are rejected.

Advanced users can keep their own compatible dataset in `dataset/`, which takes priority over the versioned public dataset in `public-data/`. The optional Anki import tools produce local data only; they do not publish anything.

## Development

```sh
npm ci
npm test
npm run build
```

The public data build uses separate, pinned, redistributable source archives. See [PUBLIC_DATA_SOURCES.md](PUBLIC_DATA_SOURCES.md) for versions, checksums, rebuild and update instructions. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for attributions and data licenses. The code is MIT licensed; dictionary data retains the licenses of its respective sources.
