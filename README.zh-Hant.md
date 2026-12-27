# 漢跡譜 · HanDuctus

**v1.4.1** · [全部 27 部作品](https://agrumestly.github.io/HanDuctus/#collection)均可直接線上播放。可試讀[多寶塔碑](https://agrumestly.github.io/HanDuctus/?work=duobao&from=P01R1G01)及[道因法師碑](https://agrumestly.github.io/HanDuctus/?work=daoyin-fashi-bei&from=P00R1G01)。[網頁資料及使用條件](docs/release-1.4.md)

[開啟作品目錄](https://agrumestly.github.io/HanDuctus/)　·　[English](README.md)　·　[資料清單](works/catalog.json)　·　[開發指南](examples/README.md)　·　[引用](CITATION.cff)

漢跡譜將歷代書法按作品、版本與字次編目。從全篇選一段，或查找一個字，並排看原圖和依推定筆序顯現的墨跡。每次出現都有自己的位置與字碼。

[![《蘭亭序》神龍本正文中的二十個「之」，依出現次序排列](assets/zhi.svg)](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L01G11)

**同一個「之」，在不同文句中怎麼寫？** 對照[第一個「之」](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L01G11)和[第二個「之」](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L02G06)，或在「釋文索引」輸入「之」，查看上圖全部二十個字例。

原有兩件作品共用「原墨」與「純黑整理」對讀頁。可切換《洛神賦十三行》的[原拓墨層](https://agrumestly.github.io/HanDuctus/?work=luoshen&mode=ink)與[純黑輪廓](https://agrumestly.github.io/HanDuctus/?work=luoshen&mode=clean)，並查閱[114 筆顯墨校訂分鏡](works/luoshen/yuban/timing-review/)。

## 作品目錄

27 個版本共 21,413 個可見字位。下表列出最早收錄的兩部。

| 作品與書家 | 所據版本 | 正文 | 筆路與校訂 |
| --- | --- | --- | --- |
| [蘭亭序](https://agrumestly.github.io/HanDuctus/?work=lanting) · 王羲之 | [神龍本](works/lanting/shenlong/) · 行書摹本 | 28 行，324 字次，另有 1 處塗墨 | 2,513 筆段 · [筆序待核](works/lanting/shenlong/notes.tsv) |
| [洛神賦十三行](https://agrumestly.github.io/HanDuctus/?work=luoshen) · 王獻之 | [東京大學藏本](works/luoshen/yuban/) · 小楷拓本 | 13 行，243 字次，另有 7 處缺位 | 2,286 筆 · [校訂中](works/luoshen/yuban/review.tsv) |

## 如何對讀

1. 點作品看全篇。按「播放」從頭顯墨，拖曳時間軸定位，按「終幀」看完筆。
2. 在釋文中點字，或勾選「選段」再點首尾兩字。字碼 `L08G17` 表示第 8 行第 17 個位置。
3. 在[神龍本「永」](https://agrumestly.github.io/HanDuctus/?work=lanting&from=L01G01)切換「原墨」與「純黑整理」。在[拓本「未」](https://agrumestly.github.io/HanDuctus/?work=luoshen&from=L08G17)點第三筆豎鉤，以 0.25× 觀察朱色筆畫。

可獨立提取、近似提取與僅可連段展示的字例會分別標示。原墨連筆可能擴展到鄰字。整理輪廓是衍生資料。筆序與節奏均為判讀，圖版無法確定書寫當時的力度與速度。

## 本機使用

安裝 Node.js 後，在專案根目錄執行以下命令，再開啟 [本機目錄](http://127.0.0.1:8130/)。

```sh
node examples/serve.mjs
```

[開發指南](examples/README.md)說明如何指定版本、嵌入頁面與新增資料。各版本共用目錄和對讀介面，各自保留墨層與筆路格式。

## 來源與使用條件

- **蘭亭序**　[故宮博物院（北京）](https://www.dpm.org.cn/collection/handwriting/228279.html)藏，故00002597。館方對舊傳馮承素摹本之說存疑。[實際圖版](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)由 A-cai 上傳，維基共享資源標示 PD-Art。詳見[來源記錄](works/lanting/shenlong/source.json)。
- **洛神賦十三行**　[東京大学総合図書館藏](https://da.dl.itc.u-tokyo.ac.jp/portal/assets/7307a4e9-674b-75ff-a2be-e4f991ce3a3f)，A00-6078。漢跡譜據館藏圖版校正、裁切及提取字形。`yuban` 為專案代號，館方未確定石系。詳見[署名及改作條件](works/luoshen/yuban/source.json)。

引用請列明[資料版本](CITATION.cff)、作品與底本。引用單字時加註字碼及顯示模式。[MIT 授權](LICENSE)適用於程式碼。圖像依各版條件使用，標註、輪廓與其他衍生資料未另行授權。
