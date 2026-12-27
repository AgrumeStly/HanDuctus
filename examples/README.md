# 共用對讀頁 · Shared viewer

在專案根目錄執行 `node examples/serve.mjs`，開啟 [作品目錄](http://127.0.0.1:8130/)。使用 HTTP 載入 ES 模組與圖版，無需安裝前端套件。

| 入口 | 用途 |
| --- | --- |
| [全篇](http://127.0.0.1:8130/?work=lanting&version=dpm-228279) | `work` 指定作品，`version` 指定版本。省略版本會採用目錄中第一個相符版本。 |
| [字例](http://127.0.0.1:8130/?work=luoshen&version=yuban&from=L08G17) | `from` 指定字碼。選字後按播放，或點逐筆縮圖。 |
| [舊入口一](lanting/index.html) · [舊入口二](luoshen/index.html) | 保留原網址，載入相同的展示模組。 |

作品共用 [畫面](../player/view.mjs)、[對讀頁](../assets/reader.mjs)與[播放控制器](../assets/playback.mjs)。切換作品時保留同一個閱讀面板、播放欄、倍率和對讀狀態，換入所選版本的資料與渲染器。預設「純黑整理」，「原墨」按所據圖版顯示原墨或原拓校訂墨層。「對讀」控制來源圖版是否並排。使用 mode=ink 或 mode=clean 直接選版，舊 mode=rubbing 仍有效。from 與 to 可指定首尾字碼。切換作品沿用目前顯示模式。只有純黑資料的版本會停用「原墨」，仍可對讀來源圖版。

拓本獨立筆層與手卷連筆的資料結構不同，assets/rubbing.mjs 負責拓本資料與共用介面的銜接。逐筆縮圖只在有逐筆資料的單字顯示。可用 node examples/reader-check.cjs http://127.0.0.1:8130/ 檢查兩作品的切換與選段（需要 Playwright 和 Chrome）。

[25 部精修資料包](../docs/release-1.4.md) 使用同一組首尾字碼、縮放與匯出控制。選頁和標示當前筆段在釋文索引旁。各版使用隨包 replay.mjs 的原生像素事件及最大透明度合成，網頁版由原生終幀匯出透明 PNG，並沿用頁內 SVG 輪廓。透明待核筆段保留於逐筆列且不可播放。單字是否可獨立分離仍以版本記錄為準。

開啟本機服務後執行 `node examples/unified-check.cjs`。此檢查從蘭亭序依序切至目錄內每個版本，檢查面板、控制器與播放欄實例、倍率、對讀、暫停、重播、終幀及瀏覽器前進後退。原有獨立嵌入入口仍可使用。

## 嵌入網頁 · Embed

將下列頁面網址換成自己的部署位置。改動查詢參數即可換作品。For a different edition, change the URL parameters. Use the [catalogue](../works/catalog.json) to look up IDs.

```html
<iframe title="蘭亭序神龍本對讀" width="100%" height="900"
  src="https://agrumestly.github.io/HanDuctus/?work=lanting&amp;version=dpm-228279&amp;from=L01G01"></iframe>
```

需要直接控制播放時，載入對應模組。兩者都提供 `ready`、`select(from, to)`、`play()` 和 `pause()`。神龍本的 `seek` 使用全篇毫秒，拓本使用選段內秒數。

```html
<script type="module" src="./player/player.mjs"></script>
<han-ductus artist="王羲之" work="蘭亭序" from="L01G01"></han-ductus>
```

```html
<script type="module" src="./examples/luoshen/player.mjs"></script>
<luoshen-player artist="王獻之" work="洛神賦十三行" from="L08G17"></luoshen-player>
```

## 新增版本 · Add an edition

1. 在 `works/<work>/<edition>/` 備好來源記錄、圖版、索引和對應墨層。沿用相容的資料格式，核對圖版權利與筆路。
2. 在 [catalog.json](../works/catalog.json) 新增一筆。以 `workId` 和 `versionId` 的組合識別版本，須與 `source.json` 一致。`directory` 相對於 `works/`，結尾保留斜線。更新書家、作品、版本、書體、行數、字次、缺位或塗墨、筆段數、時長、校訂狀態和檔案清單。
3. 設定 `cover` 為版內圖檔，`focus` 為封面 CSS object-position，`samples` 至少列一個字例，如 `[["L01G01","永"]]`。可逐筆播放時，第三欄可填筆名。拓本可另填 `repeatMark` 標記重文號字碼。
4. `format` 選擇資料讀取方式。`scroll` 使用分行墨層、時間遮罩與可選輪廓，`rubbing` 使用校正圖、透明墨層和逐字筆路。`album` 使用分頁來源、原生墨層、逐筆事件與向量輪廓。相容格式只須新增資料與目錄記錄。新格式須在 [reader.mjs](../assets/reader.mjs) 接入相應播放器。無需複製 HTML。
5. 執行 `node examples/catalog-check.mjs` 檢查檔案與字碼。開啟目錄，驗證篩選、選字、跨行、回拖與原圖對讀。同步更新兩份 README 的作品表。

The [catalogue page](../assets/site.mjs) reads edition metadata and source credits. The [shared reader](../assets/reader.mjs) arranges the controls and selects a renderer by data format. Compatible editions need only their data directory and a catalogue entry. Run `node examples/catalog-check.mjs` to verify file hashes, totals and sample IDs.
