# 王獻之《洛神賦十三行》｜東京大學藏本校訂稿

『洛神賦十三行』（東京大学総合図書館所蔵）を改変。[館藏 A006078](https://da.dl.itc.u-tokyo.ac.jp/portal/assets/7307a4e9-674b-75ff-a2be-e4f991ce3a3f)為青洲文庫石刻拓本。yuban 僅為目錄代號，石系與刻拓年代未定。據[來源記錄](source.json)中的第 4_2 圖，使用正文十三行，排除右側題款、印章與裝裱。演示的是拓本可見字形的推定顯現次序，無從判定原墨濃淡、實際力度或速度。

## 開啟與重建

在專案根目錄執行 `node examples/luoshen/serve.mjs`，開啟[本機對讀](http://127.0.0.1:8132/examples/luoshen/)。[選段、查字與嵌入](../../../examples/luoshen/README.md) · [全幅對照](../../../examples/luoshen/comparison.png) · [逐字檢查表](review.tsv) · [分鏡](proof/)

在本目錄使用 Python、OpenCV、Pillow、NumPy、SciPy。使用上輪封存的墨層和筆路（strokes/baseline.png、baseline.json）以及三組逐筆判讀（strokes/A、B、C 下的 data.json）重建。先前的 extract.py、routes/fit.py、assemble.py 用於初稿，單獨執行會覆蓋本版。

```sh
python strokes/build.py
python refine/inspect_pass.py --final
python refine/contact.py --final
python proof.py
python verify.py
```

變更字形後使用 python verify.py --catalog 更新資料目錄，再執行 python verify.py。啟動本機服務後，在專案根目錄以可載入 Playwright 的 Node.js 和 Chrome 驗證。

```sh
node examples/luoshen/audit.cjs
node examples/luoshen/study-check.cjs
node examples/luoshen/check.cjs
node examples/luoshen/check.cjs --fixture
node examples/luoshen/proof.cjs
```

## 字形與筆路

- [初稿](refine/base/)保留分框、原遮罩和候選筆路。[A 組](refine/A/)負責第 1–5 行 99 位，[B 組](refine/B/)負責第 6–9 行 76 位，[C 組](refine/C/)負責第 10–13 行 68 位。各組 data.json、mask.png 為前一輪去斑輸入。過程圖及早期輔助程式僅供追溯，勿以合併後的 index.json 作為初稿重跑分組。
- 每一字位對照拓片，參考 [Hanzi Writer Data 2.0.1](routes/README.md) 的基本筆順。分別記錄筆段方向、斷連、異寫及存疑處。沿可辨拓痕圈取白字，排除石花、裂隙、題款、鄰字殘影。缺失處不照通行本補畫。去斑後仍可能有細小殘痕或誤切。
- 合併時 edge_restore.py 依原圖擴取首行右界，recover.py、retouch.py 重核筆端並去除碎斑，precision.py 重標難點，final_pass.py 在局部沿墨校正節點。擬合只調整已給定筆路的位置，並未按空間位置自動排序。校正圖 1980 × 2565，左上為原點，box 為 x、y、寬、高，paths 為逐筆 [x,y,r]，toOriginal 將 [x,y,1] 映回原圖。
- [分鏡](proof/)左起為原拓、遮罩和逐段方向，綠起橙止。[逐字記錄](review.tsv)及[貼墨檢查](refine/quality.tsv)記錄離墨比例，僅供定位。圖版依館方條件署名及標示改作，筆順參考見 [ARPHICPL](routes/ARPHICPL.TXT)，衍生資料未另行授權，不套用程式碼 MIT。

## 本輪交接

- [逐筆表](strokes/strokes.tsv)列出字位、筆序、筆名、首尾座標與貼墨率。index.json 中 names 與 paths 逐筆對應，strokeNote 記錄本輪判讀。前版 note 留供追溯。本輪調整 113 個字位的路徑，其中 22 位更改筆數。合併後由 strokes/editor.py 校正局部，包括分開瀨的橫折和底橫、移去下方孤斑、依原拓取回棄的右下點，以及調整感字口部的左豎。
- [單筆實播](../../../examples/luoshen/stroke-study.png)示範未字第三筆。縮圖與動畫共用筆畫歸屬，紅色標出當筆。Chrome 另查單筆停點、後筆未提前出現、390px 橫向捲動、重文及缺位。

- 十三行 250 個位置，243 個可辨字位均已逐格處理，列為近似提取。67 位採本輪推定筆序，176 位標有局部存疑，包括殘筆、筆序和字形解讀。其餘 7 處以 □ 佔位，只連段對照。全篇 2,286 筆，約 10 分 29 秒。
- L05G09 為拳的重文號。L08G14、G15 保留兩個飛，前者右側疑刪記只見於原拓。L03G20 要的下部、L05G07 執的左部、L05G19 欺的右下部剝蝕，不把破口當作字。L12G11、G12 暫以匏瓜索引，異讀見[末段記錄](source/notes.md)。首行多處缺筆。另參照[故宮其他刻本](https://digitalarchive.npm.gov.tw/Collection/Detail/17289?dep=P)，不據此補造字形。
- 與初稿相比，以透明度大於 20 為界，移除 166815 個像素，另取回 13750 個像素。此為遮罩變動量，無法證實每一處切分都正確。
- [Chrome 逐筆報告](../../../examples/luoshen/audit.tsv)逐字檢查筆段中點與末端共 4,572 次，檢查顯墨單調性和單字終幀。另查全幅終幀、合成交點、跨行、重字、缺位、回拖、PNG 與 375px 視窗。[常速之](../../../examples/luoshen/L02G01.png)與[四分之一速未](../../../examples/luoshen/L08G17.png)為實播抽幀。沒有逐筆全篇雙倍率連續目視、真機觸控或使用者驗收。交點分次墨量仍屬近似。
