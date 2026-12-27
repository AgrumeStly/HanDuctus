# HanDuctus v1.4.0 · 27 部作品

[GitHub Release](https://github.com/AgrumeStly/HanDuctus/releases/tag/v1.4.0)

The repository bundles Lanting Xu and Luoshen Fu. The release asset `HanDuctus-v1.4.0-25-editions.zip` adds 25 refined editions with 20,846 visible occurrences. The project shares a reader and playback controller while keeping edition-specific renderers and recorded source evidence.

## Installation / 安裝

1. Download or clone v1.4.0 and download the separate 25-edition ZIP from Release.
2. Verify the ZIP against `SHA256SUMS.txt`. Extract at the repository root so `works/local25/catalog.json` exists; do not overwrite an existing local dataset without checking its hashes.
3. Install Node.js, run `node examples/serve.mjs` and open http://127.0.0.1:8130/#collection. The local server includes all 27 editions automatically.
4. Verify all bundled and extra data with `node examples/catalog-check.mjs --local25`.

The hosted GitHub Pages catalogue contains the two bundled editions. The extra data exceeds the GitHub Pages single-site size limit and is distributed separately rather than committed to Git. All artwork source credits and edition-specific rights are recorded in `source.json` and the archive's `HAN-DUCTUS-DATA-RIGHTS.md`. MIT covers the software, not the data or source images. Inferred strokes, timing, gaps and unverified paths remain annotated. The archive excludes the private original downloads and local verification workspace.

Desktop Chrome and simulated 390px mobile viewport tests cover each extra edition; representative end frames matched the stored masks pixel-for-pixel. No claim is made of historical brush order or physical-device testing.
