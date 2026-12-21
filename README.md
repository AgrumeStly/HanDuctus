# HanDuctus · 漢跡譜

**看同一個字在原帖裡的不同寫法，逐筆播放，取出其中一個字。**

A database of historical Chinese calligraphy with source images, glyph outlines and inferred stroke sequences.

[線上播放《蘭亭序》](https://agrumestly.github.io/HanDuctus/examples/lanting/) · [下載 v1.1.0](https://github.com/AgrumeStly/HanDuctus/archive/refs/tags/v1.1.0.zip) · [資料目錄](works/catalog.json) · [引用方式](docs/citation.md)

## 同一篇《蘭亭序》，二十個「之」

![神龍本按正文順序排列的二十個之，每個字下方為出現次序與字次編號](docs/zhi.svg)

圖中每個「之」都來自神龍本的不同位置。按正文讀序排列，從左至右、從上至下。為方便比較，各字等比例縮放到相近大小。圖中顯示的是整理後的輪廓，原帖的字距、大小與墨色可在播放器中並排查看。

我們把一個字在作品中出現的一次稱為**字次**。例如第三個「之」位於第六行第十一字，編號為 `L06G11`。在播放器點「選擇字次」，找到這個編號，按「重播」即可單獨觀看。

## 從哪裡開始？

| 我想…… | 閱讀 |
| --- | --- |
| 看全卷、慢放一筆，或下載透明單字 | [播放器入門](docs/viewer.md) |
| 了解一張圖如何變成動畫，連筆又怎麼拆 | [從圖版到動畫](docs/method.md) |
| 讀懂 JSON，取得字形、筆路和落墨時間 | [資料格式與 Python 範例](docs/data.md) |
| 在網頁嵌入動畫，用程式指定某個「之」 | [HTML 與 JavaScript](docs/web.md) |
| 在文章、展覽或研究中標明出處 | [引用、圖版來源與授權](docs/citation.md) |

## 收錄範圍

目前收錄王羲之《蘭亭序》**神龍本**，北京故宮博物院藏，傳唐馮承素摹，摹者歸屬存疑。[館藏著錄](https://www.dpm.org.cn/collection/handwriting/228279.html) · [作品資料](works/lanting/shenlong/)

| 正文行數 | 字次 | 未釋塗墨 | 推定筆段 | 全卷播放時長 |
| ---: | ---: | ---: | ---: | ---: |
| 28 | 324 | 1 處 | 2,513 | 7 分 31.338 秒 |

圖版記錄了留在紙上的墨跡。動畫中的先後、速度和回鋒是依圖推定的演示，無法據此確定書家當時的實際動作。仍有疑問的筆段附有[逐筆說明](works/lanting/shenlong/notes.tsv)。

`works/` 存放作品資料，`player/` 提供播放器，`examples/` 是可執行的示例。[MIT](LICENSE) 適用於程式碼，圖版與衍生資料的使用條件請見[來源說明](docs/citation.md)。
