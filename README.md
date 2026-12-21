# HanDuctus · 漢跡譜

中國歷代書法墨跡與推定筆順資料庫<br>
A database of historical Chinese calligraphy, ink traces and inferred stroke sequences.

[線上播放](https://agrumestly.github.io/HanDuctus/) · [下載 v1.1.0](https://github.com/AgrumeStly/HanDuctus/archive/refs/tags/v1.1.0.zip) · [資料目錄](works/catalog.json) · [引用](#引用)

## 收錄作品

| 作品 | 底本 | 正文 | 資料 |
| --- | --- | --- | --- |
| 王羲之《蘭亭序》 | [神龍本，傳唐馮承素摹](https://www.dpm.org.cn/collection/handwriting/228279.html) | 28 行，324 字次，另有 1 處未釋塗墨 | [瀏覽](works/lanting/shenlong/) · [播放](https://agrumestly.github.io/HanDuctus/examples/lanting/) |

同一字在卷中每次出現均有獨立編號。**純黑版**提供整理後的單字輪廓，可匯出 SVG 或透明 PNG。**原墨版**保留圖版提取的墨色與連帶。筆順、節奏與連筆切分均屬推定，不能據此判定書家的實際運筆。參見[存疑筆段](works/lanting/shenlong/notes.tsv)。

## 讀取資料

從 [`works/catalog.json`](works/catalog.json) 選取作品與版本。`directory` 相對於 `works/`，檔案路徑相對於版本目錄。清單列出各檔的位元組數和 SHA-256。

| 檔案 | 內容 |
| --- | --- |
| `source.json` · `LantingXu.jpg` | 館藏著錄、圖版來源與座標底圖 |
| `index.json` | 行、字次、筆段、共用筆路與原墨切分方式 |
| `clean/glyphs.json` | 單字及整行 SVG 路徑，使用 `fill-rule="evenodd"` |
| `ink.bin` | gzip 壓縮的 JSON。每行包含 RGBA 與筆段取樣，每四個值依次為行內像素索引、開始毫秒、結束毫秒、透明度增量 |
| `notes.tsv` | 原筆段 ID、判讀依據及尚存疑點 |

座標以原圖左上角為原點，向右、向下為正。`box` 依次為 x、y、寬、高，單位為像素。時間從全卷起點算起。行由右至左，字由上至下。純黑版「哉」「由」的筆序調整見 [order.mjs](player/order.mjs)。

在解壓後的根目錄用 Python 讀取第三個「之」：

```python
import json
from pathlib import Path

work = Path("works/lanting/shenlong")
index = json.loads((work / "index.json").read_text(encoding="utf-8"))
glyphs = json.loads((work / "clean/glyphs.json").read_text(encoding="utf-8"))
for line in index["lines"]:
    for item in line["occurrences"]:
        if item["text"] == "之" and item["repeatIndex"] == 3:
            print(item["id"], glyphs["glyphs"][item["id"]]["box"])  # L06G11
```

## 網頁調用

在根目錄執行 `node examples/lanting/serve.mjs`，開啟[本機播放器](http://127.0.0.1:8128/examples/lanting/)。自建網站時，將 `player/` 和 `works/` 放在同一層，以 HTTP 提供檔案。以下頁面放在兩個目錄旁：

```html
<han-ductus artist="王羲之" work="蘭亭序" glyph="之" nth="3"></han-ductus>
<script type="module">
  import "./player/player.mjs"
  const p = document.querySelector("han-ductus")
  await p.ready
  await p.play()
</script>
```

省略 `glyph`、`nth` 可播放全卷。用 `p.select("L06G11")` 指定字次，`p.select("L01G01", "L01G04")` 選取「永和九年」。`await p.setMode("ink")` 切換原墨，`await p.setMode("clean")` 切回純黑。單字模式下以 `await p.exportGlyph("svg")` 或 `await p.exportGlyph("png")` 取得純黑終稿 Blob。

## 引用

> AgrumeStly (2026). *HanDuctus · 漢跡譜* (Version 1.1.0) [Data set]. GitHub. https://github.com/AgrumeStly/HanDuctus/releases/tag/v1.1.0

引用局部時，請附底本、字次 ID 及顯示模式。例如「《蘭亭序》神龍本（`dpm-228279`），第 6 行第 11 字『之』（`L06G11`），純黑版」。若引用圖版，請另註館藏與圖版來源。機讀引文見 [CITATION.cff](CITATION.cff)。

## 來源與授權

[MIT](LICENSE) 適用於程式碼。底圖取自 [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)，該頁標示 PD-Art，並註明各地規定可能不同。標註、整理輪廓與衍生資料未另行授權。引用不等於取得再分發許可。詳見[來源記錄](works/lanting/shenlong/source.json)。
