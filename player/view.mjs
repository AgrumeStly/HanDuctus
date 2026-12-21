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
<nav aria-label="Display mode">
  <button id="clean" disabled>Black outlines</button><button id="ink" disabled>Source ink</button>
  <span id="availability" role="status"></span>
</nav>
<div class="bar">
  <nav aria-label="Text selection">
    <button id="all" disabled>Full text</button>
    <select id="first" aria-label="Occurrence or start of passage" disabled><option value="">Select occurrence</option></select>
    <select id="last" aria-label="End of passage" disabled><option value="">Single glyph</option></select>
  </nav>
  <nav aria-label="Image view">
    <button id="compare" aria-pressed="false" disabled>Compare</button>
    <select id="zoom" aria-label="Zoom" disabled>
      <option value="1">Fit width</option><option value="2">2×</option><option value="4">4×</option><option value="8">8×</option>
    </select>
  </nav>
</div>
<div id="stage">
  <figure id="original" hidden><figcaption>Source image · Read from right to left</figcaption>
    <div class="pane"><div class="sheet"><img alt="Main text of the Shenlong copy"><mark hidden></mark></div></div>
  </figure>
  <figure id="animation" hidden><figcaption>Inferred sequence · Source ink</figcaption>
    <div class="pane"><div class="sheet"><canvas aria-label="Ink sequence"></canvas></div></div>
  </figure>
  <div id="blank">Loading manuscript…</div>
</div>
<fieldset id="transport" disabled>
  <button class="primary" id="toggle">Play</button><button id="replay">Replay</button>
  <input id="seek" type="range" min="0" max="1" step="1" value="0" aria-label="Timeline in milliseconds">
  <output id="clock">— / —</output>
  <select id="rate" aria-label="Playback speed"><option>0.25×</option><option>0.5×</option><option selected>1×</option><option>2×</option></select>
  <button id="end">Final frame</button>
</fieldset>
<div id="error" role="alert"></div>
<div id="note" role="status"></div>
<nav id="exports" aria-label="Export glyph outlines">
  <span id="exportHint"></span>
  <button id="svg" disabled>Export SVG</button><button id="png" disabled>Transparent PNG · 4096 px</button>
</nav>
<div class="bar"><strong id="summary"></strong><span>Columns run right to left. Dashed borders indicate pending review.</span></div>
<div id="lines" role="group" aria-label="Select column"></div>
<details id="gaps" hidden><summary>Missing annotations by column</summary><div id="issues"></div></details>
<details id="credits" hidden><summary>Provenance, attribution and rights</summary><p id="rights"></p>
  <a id="credit" target="_blank" rel="noopener">Image record ↗</a>
</details>
`
