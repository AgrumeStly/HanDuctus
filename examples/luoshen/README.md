# 《洛神賦十三行》拓本對讀

## 純黑整理與原墨

統一 Demo 預設使用[原拓輪廓純黑](http://127.0.0.1:8132/examples/luoshen/)，點「原墨」可切換到[原拓校訂](http://127.0.0.1:8132/examples/luoshen/?mode=ink)。單字例如 [?work=luoshen&from=L08G17](http://127.0.0.1:8132/?work=luoshen&from=L08G17)。舊連結 mode=rubbing 仍可用。兩種模式共用《蘭亭序》的「純黑整理」「原墨」「對讀」、縮放與選段工具。切換版本保留選段及相對進度。「對讀」可隱藏或顯示左側拓片。右側顯示原拓純黑輪廓或校訂墨層，下載 PNG 隨模式切換。純黑版另可匯出單字 SVG。

純黑版沿用原拓輪廓，微去噪後以 2,286 筆獨立事件顯墨。交點每筆重訪，透明度取最大值。朱色只標記單筆重播。筆序和節奏為編輯推定。[交接與測試](../../works/luoshen/yuban/CLEAN.md)

## 操作

在專案根目錄執行 `node examples/luoshen/serve.mjs`，開啟 [本地頁面](http://127.0.0.1:8132/examples/luoshen/)。初始並排展示拓本和終幀。點「播放」從頭顯墨。點圖或釋文字例查看原位裁片，搜尋單字後按字碼區分重字。勾選「選段」後在釋文依次點兩端。點「全篇」復位。時間軸以秒為單位，拖曳即暫停。

選單字後，點下方任一筆的縮圖，已寫部分為黑色，該筆以朱色重播並自動停筆。可先切至 0.25× 細看轉折。按「終幀」查看完整字形。[逐筆示例](stroke-study.png)

在 p.ready 完成後，使用 p.select('L08G17') 選取「未」，再以 p.playStroke(3) 重播豎鉤。p.lookup('L08G17').strokes 提供從 1 起算的 number、筆名 name、相對於該字起點的秒數 start 和 end、首尾點 from 和 to（校正圖 x、y、半徑）。時間與筆序均為判讀。可用 audit.cjs 和 study-check.cjs 檢查逐筆事件及單筆操作。

□ 缺位連同同一行鄰字展示，不能單字下載。L05G09 顯示為重文號 〻，按「拳」檢索。p.toOriginal 為校正拓片至館藏原圖的 2 × 3 仿射矩陣。

『洛神賦十三行』（東京大学総合図書館所蔵）を改変。漢跡譜校正、裁切、提取字形並推定顯墨次序。單字 PNG 取自透明墨層的完整字框，保留原尺寸。近似字例可能包含鄰字或殘缺，匯出檔名帶字碼與狀態。使用及引用請查閱 [來源記錄](../../works/luoshen/yuban/source.json)。

## 嵌入

從專案根目錄網頁載入，資料路徑相對模組解析。此元素專用於本版。省略 from 和 to 顯示全篇，只給 from 顯示單字，加 autoplay 自動播放。

```html
<luoshen-player artist="王獻之" work="洛神賦十三行" from="L01G01"></luoshen-player>
<script type="module">
  import './examples/luoshen/player.mjs'
  const p = document.querySelector('luoshen-player')
  await p.ready
  console.log(p.lookup('L01G01')) // box 為校正拓片左上 x、y、寬、高，status 為提取狀態
  p.select('L01G01', 'L02G01')
  p.seek(p.duration / 2)
  p.play() // p.pause() 暫停，p.select() 返回全篇
</script>
```

以下顯墨規則只適用於原拓校訂版。先按筆路核心判斷像素歸屬，再沿相連墨跡向外分配邊緣。時間來自筆路投影，短點與轉折留有顯墨時間，重疊核心首次經過顯示八成，後續每次經過分攤剩餘兩成。這是交疊近似，無法分辨每次疊印的實際墨量。缺路徑的殘字整體淡入。終幀取字框內的完整墨層，不能證明筆順正確。

服務運行時，備有 Playwright 和 Chrome 的環境執行 `node examples/luoshen/check.cjs` 檢查實際資料，加 `--fixture` 只測合成交叉字。自動測試不代替逐字分鏡與倍率目視核查。

以 `node examples/luoshen/proof.cjs` 保存全篇並排終幀 comparison.png，以及常速 L02G01.png、四分之一速 L08G17.png 的瀏覽器回放分鏡。時間標籤採作品時間。
