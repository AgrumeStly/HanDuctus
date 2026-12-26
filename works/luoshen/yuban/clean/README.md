# 洛神賦十三行 · 原拓輪廓

『洛神賦十三行』（東京大学総合図書館所蔵）を改変。依據 [A006078 館藏記錄及圖像條件](../source.json)。圖像與衍生資料的授權獨立於程式碼。

正文為 1980 × 2565 像素，共 243 個可辨字次和 7 個缺位。由原拓校訂遮罩提取純黑輪廓，去除 50 處石花，恢復 76 個字位在舊框外的 7,000 個原拓像素。擴框有交疊，單字請讀 glyphs/ 下的透明 PNG 或 glyphs.json 中原圖座標的 evenodd 路徑。

stroke-visits.json.gz 按字位、筆次記錄局部像素序號、全字時間（0–65535）及透明度。交點按每次經過重播，合成時取最大透明度。strokes/ 保留獨立筆層。筆序、切分及節奏為推定。

preview.html 和 replay-clean.mjs 示範基礎事件。正式播放器另套用 [時序修訂](../clean-timing.json)，詳見[重建與驗證](../timing-review/)。在副本中執行 python -X utf8 verify.py 及 node test-replay-clean.mjs 可檢查基礎筆層與首末幀。驗證腳本可能重寫衍生檔。
