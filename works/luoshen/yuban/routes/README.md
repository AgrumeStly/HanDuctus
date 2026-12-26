# 自動候選筆路

於本目錄執行 `npm pack hanzi-writer-data@2.0.1` 和 `python fit.py`。需 NumPy、SciPy、Pillow、OpenCV。輸入上層 boxes.json 與指定的透明墨層。重跑覆蓋 candidates.json 和 audit.json，請將人工修訂另存。

[Hanzi Writer Data 2.0.1](https://www.npmjs.com/package/hanzi-writer-data/v/2.0.1) 的 medians 經由 Make Me a Hanzi 取自文鼎字型，授權見 ARPHICPL.TXT。此處改動包括拆合部件、按字框縮放、按印本墨層距離場的脊線雙向擬合、估算局部半徑。候選資料另核再散布條件，不套用程式授權。

對照[國立故宮博物院《快雪堂法帖（一）　冊　晉王獻之洛神賦》](https://digitalarchive.npm.gov.tw/Collection/Detail/17289?dep=P)釋文，晧、捥、珶、偟、鸐、迺、㚿、袿缺整字參考，依 fit.py 中 parts 組合，迺取西與近末三筆。釋文空格不代填。此比對不判定本版異文。

每筆為順序排列的原圖像素 [x,y,半徑]。audit.json 記錄包校驗值及每次出現的資料。donors 非空表示部件推定，offInk 為取樣點在墨層外的比例，farInk 為距最近路徑取樣點超過字身對角線約 1/22（下限 5 像素）的墨像素比例。二者僅供查錯。所有起止、轉折、分合和先後均待逐字看圖核驗。
