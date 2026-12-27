# HanDuctus · 漢跡譜

[Browse the collection](https://agrumestly.github.io/HanDuctus/) · [繁體中文](README.zh-Hant.md) · [Data catalogue](works/catalog.json) · [Developer guide](examples/README.md) · [Cite](CITATION.cff)

HanDuctus pairs historical Chinese calligraphy with animated readings of the surviving ink. Each occurrence has an ID and a position in a specific copy or rubbing. Study a single form, follow a connected passage or play the entire work.

[![Twenty forms of 之 in reading order in the Shenlong copy](assets/zhi.svg)](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L01G11)

**How does 之 change across a scroll?** Compare the [first](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L01G11) and [second](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L02G06) occurrences, or enter 之 in the transcript search to find all twenty forms above.

**v1.4.0** · A single reader and playback controller now supports 27 editions. The 25 additional refined editions (20,846 visible occurrences) are available in the [release data archive](https://github.com/AgrumeStly/HanDuctus/releases/tag/v1.4.0). The online catalogue retains the two bundled editions; the complete collection runs locally after extracting the archive. The original two works share a viewer with source ink and black outlines. Compare the [rubbing](https://agrumestly.github.io/HanDuctus/?work=luoshen&mode=ink) and [clean contours](https://agrumestly.github.io/HanDuctus/?work=luoshen&mode=clean), or inspect the [114-stroke timing review](works/luoshen/yuban/timing-review/).

## Collection

Two editions span 41 columns and 567 legible occurrences. Cancellations and gaps are counted separately.

| Open viewer | Edition | Coverage | Editorial record |
| --- | --- | --- | --- |
| [蘭亭序 · Lanting Xu](https://agrumestly.github.io/HanDuctus/?work=lanting) · Wang Xizhi | [Shenlong copy](works/lanting/shenlong/) · running script | 28 columns · 324 occurrences · 1 cancellation | 2,513 segments · [order under review](works/lanting/shenlong/notes.tsv) |
| [洛神賦十三行 · Luoshen Fu](https://agrumestly.github.io/HanDuctus/?work=luoshen) · Wang Xianzhi | [University of Tokyo rubbing](works/luoshen/yuban/) · small regular script | 13 columns · 243 occurrences · 7 gaps | 2,286 strokes · [review in progress](works/luoshen/yuban/review.tsv) |

## Using the viewer

1. Open a work and press **播放** to play. Drag the timeline or press **終幀** for the final frame.
2. Click a character in **釋文索引** or check **選段** and choose two endpoints. An ID such as `L08G17` means position 17 in column 8.
3. Switch between source ink and black outlines for [永](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L01G01). For [未](https://agrumestly.github.io/HanDuctus/?work=luoshen&from=L08G17), select the third thumbnail to replay the vertical hook in red at 0.25×.

Extraction may be independent, approximate or limited to a connected passage. The viewer retains neighbouring forms when needed. Stroke order and timing are editorial interpretations. The image alone cannot establish brush pressure or speed.

## Run locally

From the repository root, run the following command with Node.js and open the [local collection](http://127.0.0.1:8130/).

```sh
node examples/serve.mjs
```

The [developer guide](examples/README.md) covers embedding, edition links and adding data to the shared viewer.

The local server reads the optional 25-edition data archive. [Download v1.4.0](https://github.com/AgrumeStly/HanDuctus/releases/tag/v1.4.0), extract the archive at the repository root, and follow the [installation and rights guide](docs/release-1.4.md). The playback data is available separately, not committed to the source repository or covered by the MIT software licence.

## Citation and rights

- **Lanting Xu** · The [Palace Museum, Beijing](https://www.dpm.org.cn/collection/handwriting/228279.html) (故00002597) questions the attribution to Feng Chengsu. A-cai uploaded the [image](https://commons.wikimedia.org/wiki/File:LantingXu.jpg) to Wikimedia Commons, which marks it PD-Art. See the [source record](works/lanting/shenlong/source.json).
- **Luoshen Fu** · HanDuctus aligned, cropped and extracted forms from the [General Library, University of Tokyo image](https://da.dl.itc.u-tokyo.ac.jp/portal/assets/7307a4e9-674b-75ff-a2be-e4f991ce3a3f) (A00-6078). The project code `yuban` carries no institutional attribution to a particular stone. See the [credit and reuse terms](works/luoshen/yuban/source.json).

Cite the [dataset version](CITATION.cff) and edition. For individual forms, include the occurrence ID and display mode. The [MIT licence](LICENSE) covers software. Image terms vary by edition. Annotations, outlines and other derived data have no separate licence.
