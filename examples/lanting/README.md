# 神龍本全篇播放器 · 1.0.0

[線上播放](https://agrumestly.github.io/HanDuctus/examples/lanting/) · [筆路校訂](../../works/lanting/shenlong/final-review.tsv)

發布版下載 gzip 壓縮的 `ink.bin`，在瀏覽器中解壓為約 83 MB 的墨層 JSON。製作環境缺少壓縮檔時會改讀原始 JSON。

在專案根目錄執行 `node examples/lanting/serve.mjs`，開啟 [播放器](http://127.0.0.1:8128/examples/lanting/)。若端口已用，可在命令最後加空格和另一端口號。服務只聆聽本機，按 Ctrl+C 停止。請勿用 file:// 雙擊。瀏覽器須支援 ES 模組、structuredClone 與 findLast。未引入前端套件。

初次載入並解壓墨層，待「播放」可用後再操作。左側來源圖保留印記與紙色，右側為推定顯墨。行號由右起，虛線表示待核。選擇起點後可選終點，留空終點即指定單字。字次顯示行內識別碼與相同釋字的出現次序。可用倍率選單慢放，拖曳會暫停，按「終幀」看完筆。圖版放大後兩側同步捲動。

## 嵌入

從同一服務根目錄引用，屬本例暫用介面。初始可加 autoplay，或用 glyph="之" nth="13"、from="L01G13" to="L02G01" 擇一設定選取。

```html
<script type="module" src="/examples/lanting/player.mjs"></script>
<han-ductus artist="王羲之" work="蘭亭序"></han-ductus>
```

以下在頁面模組中執行。時間一律為全篇絕對毫秒，超界會截到當前選段兩端。

```js
await customElements.whenDefined('han-ductus')
const p = document.querySelector('han-ductus')
await p.ready
console.log(p.lookup('之')) // 含 id、line、position、box、status
const plan = p.occurrence('之', 13)
console.log(plan.status, plan.shown, plan.gaps, plan.pendingLines, plan.source)
p.compare(true)
p.setRate(0.25)
await p.seek(285715)
await p.play() // 啟動
// 以下可在後續操作中分別呼叫
p.pause()
await p.replay()
p.line(4)
p.select('L01G13', 'L02G01')
p.select() // 回全篇
if (p.available) await p.play()
```

資料由 works/lanting/shenlong/ 的 source.json、LantingXu.jpg、index.json、ink.bin 提供。若無 index.json，退回 B 組 shenlong.json 行位並提示缺漏。缺墨或未通過核對時不播放。B 組 model.mjs 決定選段與字次，C 組 ink.js 負責時鐘與顯墨。近似切分只重算衍生遮罩，連段依索引擴至相連字次。L25G07 為塗墨，保留事件位置，底字未釋。來源、歸屬與使用條件見頁面及 [資料說明](../../works/lanting/shenlong/README.md)。

## 核驗

- `node --test examples/lanting/bridge.test.mjs` 的 4 項虛構索引測試通過。另可用 `在 works/lanting/shenlong 內先執行 node pack.mjs --unpack 再執行 node verify.mjs` 重跑 D 組全篇驗證。
- [瀏覽器抽查頁](http://127.0.0.1:8128/examples/lanting/check.html) 會操作實際播放器並截取畫布，請保持前景，等候「抽查結束」。取樣時間隨幀率浮動。此次使用本機無頭 Chrome，另以滑鼠拖動正式頁，檢視實際截圖。一般視窗與觸控未測。
- 新版 28 行 324 字次，另有 1 處塗墨。2513 個推定筆段，451338 ms。每行取一處做常速與四分之一速播放，重跑方式與限制見[整合記錄](../../works/lanting/shenlong/integration.md)及[逐筆記錄](../../works/lanting/shenlong/final-review.tsv)。28 行仍待逐筆複核。
