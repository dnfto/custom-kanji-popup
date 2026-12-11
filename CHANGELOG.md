# Changelog

## 2.0.0

- Rename the plugin to Kanji Popup and align its identifier and installation folder.
- Existing local installations can move their personal dataset and settings to the new plugin folder; earlier releases retain their original identifier.

## 1.2.3

- Keep the popup inside narrow and short viewports, with consistent dimensions across tabs.
- Show photo sections only when local image files exist, and remove redundant character labels from expanded photos.

## 1.2.2

- Update dictionary downloads and offline installation links to the renamed `dnfto/obsidian-kanji-popup` repository. Preserve the existing plugin ID, settings and local data.

## 1.2.1

- Migrate stroke playback to CSS classes and normalized SVG path lengths; preserve drawing, repeat and stroke-number controls.
- Use searchable declarative Obsidian settings and safe typed settings loading/snapshots.
- Replace deprecated caret hit testing with standards-based caret positioning and geometric Range fallback for older WebKit.
- Remove duplicate mobile height declarations and add automated Obsidian checks and attested core-only releases.
- Keep the optional complete offline ZIP under the public data release, separate from the three Obsidian plugin files.

## 1.2.0

- Provide a ready-to-use, openly licensed dictionary with on-demand downloads and complete offline packaging.
- Prefer an existing personal dataset without uploading or publishing it.
- Include an empty image field in every public kanji record; support local image overrides and expandable personal kanji/component images without changing the fixed popup size.
- Preserve independent example scrolling and multilingual interface, with attributed public examples and English fallback definitions.

## 1.1.1

- Fix the cross-platform dependency lockfile so Linux CI and clean installations can rebuild the plugin. No changes to popup behavior or data.

## 1.1.0

- Keep the popup width and height identical across Writing, Components and Vocabulary. Scroll only the tab content, with a separate bounded scroll area for expanded examples, loaded in batches while scrolling.
- Search all vocabulary sources together; remove dictionary-source filters and source badges.
- Add Korean, English and Japanese interfaces, including localized part-of-speech labels, settings and command names. Follow Obsidian's language by default.
- Retain the original local dictionary text and no-photo design.

## 1.0.0

- Initial standalone long-press kanji popup with writing and stroke animation, components, vocabulary, examples and history.
