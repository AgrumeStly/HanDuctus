# 資料格式與 Python 範例

[返回首頁](../README.md) · [動畫原理](method.md) · [網頁調用](web.md)

以下以 [v1.1.0](https://github.com/AgrumeStly/HanDuctus/releases/tag/v1.1.0) 為準。先下載原始碼並解壓。在含有 `works/` 的根目錄執行下列 Python 3 程式，無須安裝第三方套件。

## 先找作品，再找字

[作品目錄](../works/catalog.json)中的 `workId` 指作品，`versionId` 指所據版本。例如 `lanting` 和 `dpm-228279`。同一作品的不同摹本可能有不同的行序和字形。跨版本引用時不要只寫字次 ID。

```text
works/catalog.json
└── lanting/shenlong/          相對於 works/
    ├── source.json           書家、摹者、館藏、圖版與使用條件
    ├── LantingXu.jpg         4513 × 1480 像素的座標底圖
    ├── index.json            行、字次、筆段及共用關係
    ├── clean/glyphs.json     純黑單字與整行的向量輪廓
    ├── ink.bin               原墨像素與時序，gzip 壓縮的 JSON
    └── notes.tsv             仍有疑問的筆段及原因
```

目錄中的 `files[].path` 相對於版本目錄。`bytes` 與 `sha256` 可用來核對下載結果。只需要靜態字形時，讀取索引與輪廓即可。

## 找出卷中所有「之」

```python
import json
from pathlib import Path

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

root = Path("works")
catalog = read(root / "catalog.json")
edition = next(w for w in catalog["works"] if w["versionId"] == "dpm-228279")
work = root / edition["directory"]
index = read(work / "index.json")
matches = [g for line in index["lines"] for g in line["occurrences"]
           if g["text"] == "之"]
g = next(g for g in matches if g["repeatIndex"] == 3)
print(len(matches), g["id"], g["box"])
```

預期輸出為 `20 L06G11 [3139, 1303, 74, 94]`。下列範例沿用同一個 Python 工作階段。

| 欄位 | 如何讀 |
| --- | --- |
| `id` | `L06G11` 表示右起第 6 行、由上往下第 11 個位置。編號從 1 開始 |
| `repeatIndex` | 同一釋字在全卷第幾次出現。第三個「之」的值為 3 |
| `box` | 原圖左上角為原點，向右、向下為正。四個值依次是左、上、寬、高，單位為像素 |
| `status` | 原墨可獨立取用 `independent`、近似切分 `approximate` 或僅可連段 `connected-only` |
| `role` | `cancellation` 是塗墨事件。統計正文時排除它，否則會多算一字 |

## 把第三個「之」存成 SVG

```python
atlas = read(work / "clean/glyphs.json")
shape = atlas["glyphs"][g["id"]]
x, y, w, h = shape["box"]
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}">'
       f'<path fill="black" fill-rule="evenodd" d="{shape["d"]}"/></svg>')
Path("L06G11.svg").write_text(svg, encoding="utf-8")
```

用瀏覽器打開 `L06G11.svg`，會看到單獨的「之」。輪廓使用原圖絕對座標，應保留 `viewBox` 的起點。這個字的整理版外框是 `[3140, 1304, 71, 91]`，與索引定位框略有不同。`evenodd` 讓內孔保持透明。`inferred` 和 `note` 說明額外的推定整理，並不表示書寫先後已被證實。

## 查看筆路與時間

```python
segments = [s for stroke in index["strokes"] for s in stroke["segments"]
            if g["id"] in s["owners"]]
for s in segments:
    print(s["id"], s["points"][0], s["points"][-1])
```

第一段輸出 `L06G11S01 [3155, 1305, 108364] [3174, 1316, 108427]`。每個節點是 `[x, y, 全卷毫秒]`。查詢時用 `owners`，同一筆段可能屬於兩個字。回放整段時按筆段 ID 去重。`derivatives` 記錄部分字例近似切分所用的時間區間。

## 什麼時候需要 ink.bin？

輪廓回答「字的形狀」，筆路回答「往哪裡寫」。要知道筆身寬度內每個墨點何時顯現，還需讀取墨層。解壓後約 83 MB，解析成 Python 物件還會佔用更多記憶體。

```python
import gzip

with gzip.open(work / "ink.bin", "rt", encoding="utf-8") as f:
    ink = json.load(f)
line = next(row for row in ink["lines"] if row["id"] == "L06")
mask = next(s for s in line["segments"] if s["id"] == "L06G11S01")
pixel, start, end, delta = mask["samples"][:4]
left, top, width, height = line["box"]
print(left + pixel % width, top + pixel // width, start, end, delta)
```

每行的 `rgba` 為逐像素顏色與透明度；`samples` 每四個數值記錄行內像素索引、開始毫秒、結束毫秒、透明度增量。交叉或回鋒時，同一像素可多次出現。純黑播放另用[輪廓顯墨邏輯](../player/clean.mjs)，「哉」「由」的局部先後調整見 [order.mjs](../player/order.mjs)。
