# Changelog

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
