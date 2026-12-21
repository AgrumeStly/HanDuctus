# HanDuctus · 漢跡譜

[繁體中文](#繁體中文) · [Viewer](https://agrumestly.github.io/HanDuctus/examples/lanting/) · [Catalogue](works/catalog.json) · [Citation](CITATION.cff)

HanDuctus is a digital corpus of historical Chinese calligraphy. It indexes each occurrence of a character by its position in a specific manuscript or reproduction. The twenty forms of 之 in the *Preface to the Orchid Pavilion Gathering* (蘭亭序), for example, can be compared individually or studied in the passages in which they occur.

![Twenty occurrences of 之 in the Shenlong copy, in reading order](assets/zhi.svg)

## The Shenlong copy

The first dataset covers the main text of the Shenlong copy of Wang Xizhi’s preface. The [Palace Museum, Beijing](https://www.dpm.org.cn/collection/handwriting/228279.html) (故00002597) questions the traditional attribution of the copy to Feng Chengsu. The [digital image](https://commons.wikimedia.org/wiki/File:LantingXu.jpg) used for annotation was uploaded to Wikimedia Commons by A-cai.

The [edition](works/lanting/shenlong/) records 324 character occurrences and one cancellation across 28 columns. The [player](player/) displays the surviving ink in an inferred sequence of 2,513 segments. Where a stroke connects adjacent characters, the sequence preserves the connection. Stroke order and timing are editorial interpretations. The image alone cannot establish brush pressure or speed. [Editorial notes](works/lanting/shenlong/notes.tsv) identify uncertain readings.

## Citation and rights

Cite the [dataset version](CITATION.cff), edition and, for individual forms, the occurrence identifier and display mode. The [MIT licence](LICENSE) covers the software. Commons marks the image PD-Art. The [source record](works/lanting/shenlong/source.json) documents image provenance and use conditions. No separate licence has been granted for annotations, outlines or other derived data.

## 繁體中文

漢跡譜是中國歷代書法的數位資料庫。每一字次均依所據版本及其在原卷中的位置編目。以《蘭亭序》為例，卷中二十個「之」字可逐一比對，也可置於原有文句中考察其寫法與連帶。

### 《蘭亭序》神龍本

首批資料收錄王羲之《蘭亭序》神龍本正文。[北京故宮博物院](https://www.dpm.org.cn/collection/handwriting/228279.html)藏此卷（故00002597），對舊傳唐代馮承素所摹之說存疑。標註所據[數位圖版](https://commons.wikimedia.org/wiki/File:LantingXu.jpg)由 A-cai 上傳至維基共享資源。

[本卷](works/lanting/shenlong/)正文共 28 行，計 324 字次，另有塗墨一處，底字未釋。[播放器](https://agrumestly.github.io/HanDuctus/examples/lanting/)依推定次序呈現 2,513 個筆段，保留跨字連筆。筆順與節奏出自編者判讀，僅憑圖版無從確知運筆的力度與速度。存疑之處見[校勘記錄](works/lanting/shenlong/notes.tsv)。

### 引用與授權

引用時請註明[資料集版本](CITATION.cff)及所據底本，引用單字另列字次識別碼與顯示模式。[MIT 授權](LICENSE)僅適用於程式碼。維基共享資源將圖版標為 PD-Art，出處及使用條件見[來源記錄](works/lanting/shenlong/source.json)。標註、整理輪廓及其他衍生資料未另行授權。
