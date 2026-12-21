# 在網頁播放 HanDuctus

[返回首頁](../README.md) · [完整範例](../examples/lanting/index.html) · [資料格式](data.md)

## 本機先跑一次

下載 [v1.1.0](https://github.com/AgrumeStly/HanDuctus/archive/refs/tags/v1.1.0.zip) 並解壓。安裝 Node.js 後，在含有 `works/` 的目錄開啟終端機：

```sh
node examples/lanting/serve.mjs
```

開啟 [本機播放器](http://127.0.0.1:8128/examples/lanting/)。等播放鍵可用，按下後應由「永」開始顯墨。按 Ctrl+C 停止服務。若連接埠已被佔用，可在命令末尾加上 `8129`，網址也改用該埠。

## 嵌入自己的網站

把 `player/` 和 `works/` 原樣放在同一層。下面的 HTML 放在兩個目錄旁，由你的靜態網站伺服器提供。內附的本機服務只開放範例及指定資源路徑。

```html
<!doctype html>
<html lang="zh-Hant">
<meta charset="utf-8">
<title>第三個之</title>
<han-ductus artist="王羲之" work="蘭亭序" glyph="之" nth="3"></han-ductus>
<script type="module">
  import "./player/player.mjs"
  const p = document.querySelector("han-ductus")
  await p.ready
  p.setRate(0.5)
  await p.play()
</script>
</html>
```

這會以半速播放第三個「之」。目前支援王羲之《蘭亭序》神龍本。播放器初始載入整卷，指定單字只改變播放範圍。若只需靜態單字，可直接[讀取向量資料](data.md)。

| 初始畫面 | 在標籤上使用的屬性 |
| --- | --- |
| 全卷 | 保留 `artist`、`work`，省略選字屬性 |
| 第三個「之」 | `glyph="之" nth="3"` |
| 永和九年 | `from="L01G01" to="L01G04"` |
| 原墨版 | 加上 `mode="ink"`。預設為 `clean` |

## JavaScript 速查

以下操作沿用範例中的 `p`，在 `await p.ready` 之後按需要呼叫。

| 操作 | 呼叫 |
| --- | --- |
| 查出所有「之」的編號 | `p.lookup("之").map(g => g.id)` |
| 指定字次、選段或全篇 | `p.select("L06G11")`、`p.select("L01G01", "L01G04")`、`p.select()` |
| 播放、暫停、重播 | `await p.play()`、`p.pause()`、`await p.replay()` |
| 改變速度 | `p.setRate(0.25)`，另支援 0.5、1、2 |
| 跳至第三個「之」的起點 | 先選全篇，再 `await p.seek(108364)`。時間以全卷毫秒計 |
| 原墨或純黑 | `await p.setMode("ink")`、`await p.setMode("clean")` |
| 取得純黑終稿 Blob | `await p.exportGlyph("svg", "L06G11")` 或 `await p.exportGlyph("png", "L06G11")` |
| 下載選定的單字 | `await p.download("svg")` 或 `await p.download("png")` |

**載入失敗時**，先確認網址使用 HTTP 或 HTTPS，瀏覽器支援 `DecompressionStream`，伺服器以 JavaScript 類型提供 `.mjs`。請原樣提供 `ink.bin`，解壓縮由播放器完成。若只能看到原墨，請檢查 `works/lanting/shenlong/clean/glyphs.json` 是否可讀。
