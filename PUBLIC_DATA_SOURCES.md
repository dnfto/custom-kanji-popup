# Public dataset sources

Public dataset version: `data-20261208`. No files from a personal Anki collection are used in this build.

| Input | SHA-256 |
|---|---|
| `jmdict-examples-eng-3.6.2+20261208010459.json.tgz` | `7c4b429dbfda6f48c7761657eed3bf98bb699c03372c9a6aa853cff72ce32823` |
| `kanjidic2-en-3.6.2+20261208010459.json.tgz` | `0dfb24d708c9550ae8433a7088ccafeced0a0af740f4eebd444da6e0a48e7bd0` |
| `kanjivg-20260714-main.zip` | `b5df6cd2bc249dd49b8041eb99e38ba9f8dc6b9ea57962a80084b4a315d1a7fc` |
| `kradfile-3.6.2+20261208010459.json.tgz` | `579f03ccaadc1a0833614857d83e05cc7c33b529a4516a05fc85afcdf9720ed6` |
| `wiktionary-ja-ko-2026-10-01.json.gz` | `eac0ff52c156ab04ad5c078d7ad1dadf096778bccec258d386dbee9cce1a5ef2` |

Source releases:
- [JMdict example-enabled English, KANJIDIC2 English and KRADFILE JSON, 3.6.2+20261208010459](https://github.com/scriptin/jmdict-simplified/releases/tag/3.6.2%2B20261208010459)
- [KanjiVG r20260714 main SVG archive](https://github.com/KanjiVG/kanjivg/releases/tag/r20260714)
- [Korean Wiktionary extraction, Custom Furigana data-4.0.0](https://github.com/dnfto/custom-furigana/releases/tag/data-4.0.0)

## Rebuild and update
Download the above archives into `public-input/`. For the Korean gloss archive, remove the release asset `data-` prefix from its file name. Run:

```sh
python3 scripts/build-public-data.py public-input public-data --tag data-20261208
npm test
npm run build
```

To update the dictionary, select current licensed source versions, update the pinned URLs/checksums (and the Wiktionary hash argument if changed), regenerate the public shards under a new versioned data tag, verify the licenses and tests, publish the new data release, and rebuild the plugin. Existing personal datasets and custom images are not overwritten. The public ZIP includes the same versioned shards. Check for source updates regularly.

See THIRD_PARTY_NOTICES.md for the license terms.
