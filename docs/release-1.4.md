# HanDuctus v1.4.1 · 27 部作品

[GitHub Release](https://github.com/AgrumeStly/HanDuctus/releases/tag/v1.4.0)

All 27 editions play on [GitHub Pages](https://agrumestly.github.io/HanDuctus/#collection). The web edition uses resized WebP comparison images. Pixel positions, arrival times and alpha values are encoded losslessly. The original v1.4.0 offline package remains available for full-size source images. The release asset `HanDuctus-v1.4.0-25-editions.zip` adds 25 refined editions with 20,846 visible occurrences. The project shares a reader and playback controller while keeping edition-specific renderers and recorded source evidence.

## Optional original-resolution archive / 選用原尺寸圖版

1. Download or clone v1.4.0 and download the separate 25-edition ZIP from Release.
2. Verify the ZIP against `SHA256SUMS.txt`. Extract at the repository root so `works/local25/catalog.json` exists; do not overwrite an existing local dataset without checking its hashes.
3. Install Node.js, run `node examples/serve.mjs` and open http://127.0.0.1:8130/#collection. The local server includes all 27 editions automatically.
4. Verify all bundled and extra data with `node examples/catalog-check.mjs --local25`.

For v1.4.1, simply run the server from the repository. If the optional archive is installed, its local records take precedence. Use `node examples/serve.mjs 8130 --web` to test the published data. All artwork source credits and edition-specific rights are recorded in `source.json` and the archive's `HAN-DUCTUS-DATA-RIGHTS.md`. MIT covers the software, not the data or source images. Inferred strokes, timing, gaps and unverified paths remain annotated. The archive excludes the private original downloads and local verification workspace.

Desktop Chrome and simulated 390px mobile viewport tests cover each extra edition; representative end frames matched the stored masks pixel-for-pixel. No claim is made of historical brush order or physical-device testing.
