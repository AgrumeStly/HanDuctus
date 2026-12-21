# 幾何顯墨試驗

離線開啟同目錄的 `index.html`。本試驗只用自製幾何圖，時間為試設值。正式目標為北京故宮藏神龍本全篇正文，圖版、字次與推定筆路由正文及索引端提供。此目錄沒有真跡素材。

## 給正文與播放器整合端

以一般 `script` 載入 `ink.js`，無依賴。這是內部試驗入口，尚未定為公開 API。

```js
const player = InkPlayback.mount(canvas, manifest, loadLine, onFrame, onError)
await player.seek(0)      // 毫秒，定位會暫停
player.setRate(1)         // 亦可用 0.25
await player.play()       // 啟動，終幀再播從頭開始
player.pause()
```

- `manifest.source` 沿用索引的 `versionId`、`imageSize: [width,height]`。綁定同版、同一座標系的正文原墨，排除題跋印記。原點在圖版左上，x 向右，y 向下，單位為原圖像素。
- `manifest.lines` 按正文右起順序。每行給 `id`、`box: [x,y,width,height]`、`startMs`、`endMs`。整篇同一毫秒時間軸，行間可留白。以索引筆段 `points` 的第三欄為時基，行框須包含全部分配到該行的墨跡。缺口須在上層明示，不能把未核行當空行補時。
- `loadLine(line)` 按需同步或非同步返回 `{id: line.id, rgba, segments}`。行框內原墨 `rgba` 為逐列由左至右、由上至下的非預乘 `Uint8ClampedArray`，透明背景 RGBA 全零。每段 `{id, samples}` 對應唯一索引筆段，`samples` 為 `Uint32Array`，每四個值依序是行框內像素編號 `localY * width + localX`、開始顯墨的全篇毫秒、完成顯墨的全篇毫秒、增加的 alpha（1–255）。各段在同一像素的增量總和須等於原墨 alpha。時間與墨量遮罩是額外標註，無法僅從字框或中心線推得。
- 保留 `stroke.id`、`segment.owners`、字次及提取狀態供索引回查。共享筆段按 ID 只發一次，跨行段歸入首個所屬行並擴展行框。行框可重疊，非透明像素不可重複分配。不可分離的交叉須放在同一載入單元內。
- `onFrame(timeMs, playing)` 回報播放進度。載入失敗時播放暫停並通知 `onError(error)`，主動呼叫的 `seek` 失敗則由呼叫端捕捉。讀取 `player.durationMs`、`player.timeMs`、`player.playing`。無 DOM 測試可用 `InkPlayback.timeline(manifest, loadLine)`，`await roll.seek(ms)` 後讀 `roll.frame`，該陣列會重用。
