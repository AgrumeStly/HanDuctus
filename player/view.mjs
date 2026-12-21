export const view = `
<style>
:host{display:block;font:14px/1.6 system-ui,sans-serif;color:#2d3029;--red:#893523;--line:#c5c3b7}
*{box-sizing:border-box}
[hidden]{display:none!important}
nav,fieldset,.bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border:0;margin:0;padding:0}
.bar{justify-content:space-between;margin:10px 0}
button,select{background:#fffefa;border:1px solid var(--line);font:inherit;color:inherit;padding:6px 11px;border-radius:3px;cursor:pointer}
button:enabled:hover,select:enabled:hover{border-color:var(--red)}
button:disabled,select:disabled{opacity:.56;cursor:default}
button.primary,[aria-pressed=true]{background:var(--red);color:white;border-color:var(--red)}
select{max-width:min(100%,235px)}
#stage{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
#stage.split{grid-template-columns:repeat(2,minmax(0,1fr))}
figure{min-width:0;margin:0}
figcaption{margin:4px 0 7px;color:#69675e;font-size:13px}
.pane{overflow:auto;background:#ede8da;box-shadow:inset 0 0 0 1px #ddd8cb;position:relative;max-height:64vh}
.sheet{width:100%;position:relative}
img,canvas{width:100%;display:block}
mark{position:absolute;outline:2px solid #b23420;background:rgba(255,230,120,.14);pointer-events:none}
#blank{display:grid;place-items:center;padding:30px;min-height:100px;color:#706754}
#clock{font-variant-numeric:tabular-nums}
#seek{accent-color:var(--red);flex:1;min-width:140px}
#transport{padding:14px 0;border-bottom:1px solid var(--line)}
#lines{margin:12px 0;display:grid;direction:rtl;grid-template-columns:repeat(auto-fit,minmax(34px,1fr));gap:4px}
#lines button{direction:ltr;padding:5px 0;font-variant-numeric:tabular-nums}
#lines .pending{border-style:dashed}
#lines .active{box-shadow:inset 0 -4px var(--red)}
#note,#error{color:var(--red);margin:8px 0}
summary{cursor:pointer}
details{font-size:13px;color:#59584e;margin:10px 0;overflow-wrap:anywhere}
#issues{max-height:170px;overflow:auto;white-space:pre-line}
a{color:inherit}
@media(max-width:680px){#stage.split{grid-template-columns:minmax(0,1fr)}#seek{order:-1;flex-basis:100%}#lines{grid-template-columns:repeat(7,1fr)}}
#animation.black .pane{background:transparent;box-shadow:none}
#exportHint{flex:1;min-width:160px;color:#655f54}
#exports{margin:10px 0}
</style>
<nav aria-label="墨跡版本">
  <button id="clean" disabled>純黑整理</button><button id="ink" disabled>原墨</button>
  <span id="availability" role="status"></span>
</nav>
<div class="bar">
  <nav aria-label="選取正文">
    <button id="all" disabled>全篇</button>
    <select id="first" aria-label="指定字次或選段起點" disabled><option value="">選擇字次</option></select>
    <select id="last" aria-label="選段終點" disabled><option value="">單字</option></select>
  </nav>
  <nav aria-label="圖版檢視">
    <button id="compare" aria-pressed="false" disabled>並排對照</button>
    <select id="zoom" aria-label="放大倍率" disabled>
      <option value="1">適合寬度</option><option value="2">放大 2 倍</option><option value="4">放大 4 倍</option><option value="8">放大 8 倍</option>
    </select>
  </nav>
</div>
<div id="stage">
  <figure id="original" hidden><figcaption>來源圖版　從右向左讀</figcaption>
    <div class="pane"><div class="sheet"><img alt="神龍本正文圖版"><mark hidden></mark></div></div>
  </figure>
  <figure id="animation" hidden><figcaption>推定筆順　原墨顯現</figcaption>
    <div class="pane"><div class="sheet"><canvas aria-label="正文顯墨回放"></canvas></div></div>
  </figure>
  <div id="blank">讀取正文資料中…</div>
</div>
<fieldset id="transport" disabled>
  <button class="primary" id="toggle">播放</button><button id="replay">重播</button>
  <input id="seek" type="range" min="0" max="1" step="1" value="0" aria-label="全篇時間，毫秒">
  <output id="clock">— / —</output>
  <select id="rate" aria-label="播放速度"><option>0.25×</option><option>0.5×</option><option selected>1×</option><option>2×</option></select>
  <button id="end">終幀</button>
</fieldset>
<div id="error" role="alert"></div>
<div id="note" role="status"></div>
<nav id="exports" aria-label="匯出純黑單字">
  <span id="exportHint"></span>
  <button id="svg" disabled>匯出 SVG</button><button id="png" disabled>透明 PNG · 4096 px</button>
</nav>
<div class="bar"><strong id="summary"></strong><span>右起行序　虛線為待核行</span></div>
<div id="lines" role="group" aria-label="按行選取"></div>
<details id="gaps" hidden><summary>查看逐行缺口</summary><div id="issues"></div></details>
<details id="credits" hidden><summary>圖版來源、歸屬與使用條件</summary><p id="rights"></p>
  <a id="credit" target="_blank" rel="noopener">查看圖檔記錄 ↗</a>
</details>
`
