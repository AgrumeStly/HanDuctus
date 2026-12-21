# 神龍本正文資料 · 1.0.0

[故宮館藏](https://www.dpm.org.cn/collection/handwriting/228279.html)著錄故00002597，前紙 13 行、後紙 15 行。摹者沿館藏定名，歸屬存疑。對照[館方預覽](https://img.dpm.org.cn/Uploads/Picture/2017/04/21/s58f9aaae8d392.jpg)與 [Commons 正文圖](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)，右起行序、第四行旁補、中央朱印分布、第二十五行大片塗墨及末行重墨相合，據此判為同一本幅。未做館方原檔像素配準。A 組來源說明在本次檢查時尚未出現，待交叉核對。

實際輸入為 [Wikimedia Commons 的 LantingXu.jpg](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)，由 A-cai 上傳，原檔 SHA-256 見 [source.json](source.json)。該頁標示 PD-Art 與 Public Domain Mark 1.0，並提示不同地區對翻拍圖的規定可能不同。故宮館方圖版僅供比對，未收錄。程式碼的 MIT 授權不涵蓋圖版、標註或衍生資料，後兩者未另行指定授權。

播放器直接讀取 `ink.bin`。要執行驗證腳本，請先在本目錄執行 `node pack.mjs --unpack` 還原 `ink.json`，已有檔案時會拒絕覆蓋。重建資料後執行 `node pack.mjs` 以更新播放檔。[末輪逐筆記錄](final-review.tsv)列出保留疑點和依據。

## 交接

- index.json 接 B 組 buildIndex。ink.json 接 E 組 connect，約 85 MB，採未壓縮逐行遮罩陣列。原圖左上為零，框為 x、y、寬、高。依原卷右起直行向下，點為 x、y、全篇毫秒。字次以行內讀序編號，repeatIndex 是相同釋字的第幾次出現。
- [逐行進度](coverage.md)中的□為 L25G07 塗墨事件。為了讓索引保留可回放的表層墨跡，放在 occurrences 並註記 role=cancellation，統計字數須排除此項。底字及改寫層次未知。readingAlternative 只作讀法參考。異體與俗寫未窮盡。
- 行界、字序、旁補及接觸區由執行端對圖初標。全卷 28 行的 verified 均為 false。
- L04G03–04 山峻可近似提取，僅單字衍生時按共用段中點切時。L17G09–10 向之、L22G10–11 嗟悼僅可兩字連段展示。每對接觸區僅分配一次，接觸不等同確有牽絲，其餘 independent 只表示當前遮罩可分，細牽絲仍待核。
- [上下對照](comparison.png)為來源與終幀墨層縮覽。[分區圖](review.png)以交替顏色標出字區。alpha.png 是全幅墨量。依紅通道、局部紙色、色差及連通域估算透明度，墨色按實測明暗轉中性。印泥覆蓋的寄、躁、敘局部偏淡，細線與飛白仍受 JPEG 雜訊及去印閾值影響。

## 筆序校訂進度

[本輪整合與待核清單](integration.md) · [逐行進度](coverage.md) · [逐字清單](order/records.tsv) · [逐筆離墨](order/paths.tsv)

324 字次已依本幅定點，原 41 字次與三批新增 283 字次均為 source-anchored。全篇 2513 個推定筆段，451338 ms。全字門檻無警示，另有 22 條單字筆路離墨超過 8%。28 行均待核。L25G07 為 unresolved，保留原 8 段表層墨跡，不推測底字。批次資料已合併，切勿再次追加。

### 查證範圍

[教育部筆順原則](https://stroke-order.learningweb.moe.edu.tw/page.jsp?ID=23)與[年](https://stroke-order.learningweb.moe.edu.tw/dictMean.jsp?ID=24180)供楷書次序參照。逐字方向見 reference.json，取自 [g0v 整理的教育部資料](https://github.com/g0v/zh-stroke-data) 的 utf8/小寫十六進位碼.xml 中 Track 方向，例如[年 XML](https://raw.githubusercontent.com/g0v/zh-stroke-data/master/utf8/5e74.xml)。僅取方向提示，未套用楷書座標。206 種釋字中 199 種取得方向，永、禊、羣、有、暎、俛、迹留空。XML 軌跡數不等同筆數，年的末豎按一筆下貫。

[香港教育局《中學教師書法字帖》行書技法](https://www.edb.gov.hk/attachment/tc/curriculum-development/kla/arts-edu/resources/va-chinese-arts/cdi020092147i.pdf#page=2)參考例 29 永短撇、30 和平撇、53 九豎彎鉤、21 年與畢懸針豎，另參照至的挑出、是的牽絲、迹與生的省筆、暢的方圓轉折。只作筆法參考。未取得可核的同版逐筆示範影片，無法證明古人運筆、力度及速度。

### 從導線到增量

routes.txt 每字次一列，空格隔開落筆，字串每兩碼表示一個 x、y 折點，0 至 k 對應字框的 0 至 20 等分。@ 表示改讀 opening.json 的原圖 x、y、半徑，或 details.txt 的字框 50 等分 x、y、半徑，後者半徑按短邊縮放，斜線分隔落筆。每筆從首點到末點，折返仍依點序。timing.json 凍結字次起訖、接觸區和原 RGBA 指紋。字內依長度、轉折及提筆間隔重新分時。

directed.py 依沿程半徑求每個墨點進出筆觸的區間，分離同一筆離開後再進入的到達事件。以局部距離和筆寬加權，首遍權重乘 2.45 以保持連貫，逐次累積取整再求差。167,907 個像素有多次非零增量。疊墨總量逐點等於原 alpha。極淡點若不足分配，保留點序，部分經過可能沒有可見增量。僅隔一個取樣點的短暫離開視為連續。未被估計筆寬涵蓋的原墨仍按鄰近筆路分配，濃淡交界、遠離導線的孤墨和接觸區需複核。

## 重跑

在本目錄執行，Python 需 NumPy、SciPy、OpenCV。lines.txt 每列為左右界、釋字與切線 y。旁補及跨界筆鋒見 extract.py。

1. `python -B -X utf8 build.py` 從本地底圖重建，先套用三窗校正再編時，逐行斷言增量總和。輸出兩份 JSON、墨量圖、校樣及 order/L01.png 至 L28.png。分鏡首格為來源，藍色表示當筆涵蓋，紅點表示末端，灰黑為已寫部分。分鏡僅表示分配區域，格子縮放至正方形。
2. `python -B local_ink.py` 核對全部行的固定 RGBA 指紋。`python -B grid.py 4` 可重生第四行的定位圖。
3. `node verify.mjs` 使用 B、C、E 實際模組，調用 proof.py。查 325 項索引、選段、三處共用區每 4 ms、回拖、完整終幀 RGBA、開頭四字空移，並生成[逐筆引擎幀](order/opening.png)和[交點放大](order/crossings.png)。後者每列依次為底圖、首次到達前中後及再次到達前中後。永 (3969,105) 同筆回走，九 (3977,312)、年 (3987,412) 和 (3987,444) 跨筆交疊。四點皆核對增量、後筆指定遠點未提前出現及逆向幀一致。另用合成三次折返檢查演算法。
4. `node --test ../../../examples/lanting/bridge.test.mjs` 重跑 E 組四項回歸。`node browser-check.cjs` 需 Node 可載入 playwright 且已安裝 Chrome，使用本機 18246 埠。實跑 E 組 check.html 及九、年各 1×、0.25× 的八次取樣，輸出[無頭 Chrome 截圖](browser-check.png)。已實測永、向之、重播、跨行拖曳及三字靜態對照。終幀與 alpha.png 差異 0 / 6,679,240。未逐字慢放全篇，尚未使用者驗收。

## 三處疊印局部校正

[三倍對照](local-check.png)由左至右為底圖、校正前、校正後及青色差異標記。三列依次為寄、躁、敘。只提高既有不透明度，每點最多增加 55/255，該校正保留 RGB、位置及空白，本輪另依筆路重編時序。以原圖左上為起點，以下窗口採左閉右開。

| 字次 | 窗口 x、y | 變更像素 | 判讀與保留缺口 |
|---|---|---:|---|
| L13G03 寄 | 2122–2166、281–377 | 88 | 左上與中央斜筆有深色墨點。印框右緣縱線遮住的斷口未連補。 |
| L14G06 躁 | 1999–2061、666–757 | 132 | 右部豎筆與右伸兩筆的邊緣有深色延續。印框交點及橫印分隔處仍偏淡。 |
| L26G01 敘 | 378–474、77–176 | 1056 | 圓印內兩側筆身及右下捺仍見深色。印內斜向留白未推補，印下原濃度未知。 |

三窗內同時要求原墨量至少 40、原圖 R≤88、G≤52、B≤56、R−G 在 15 至 38，且 3×3 內至少五點達暗色門檻。四處附近純印對照窗命中為零，放大未見新增印框。色彩混合與 JPEG 誤差仍無法完全排除。
