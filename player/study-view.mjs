export const studyStyle=`<style id="studyStyle">
#study[hidden]{display:none}
#study{padding:10px 0;border-bottom:var(--line);font:14px/1.6 system-ui}
#study header{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#study strong{font-weight:600;color:var(--red)}
#strip{display:flex;overflow-x:auto;gap:6px;padding:9px 0 5px;scrollbar-width:thin}
#strip button{flex:none;min-width:82px;background:#fffefa;color:#42382e;padding:5px 6px;font-size:13px}
#strip button:hover,#strip button[aria-pressed=true]{border-color:var(--red);box-shadow:inset 0 -3px var(--red);color:var(--red)}
#strip canvas{width:74px;height:74px;margin:auto}
#current{font-variant-numeric:tabular-nums}
</style>`
export const studyPanel=`<div id="study" hidden>
<header><strong id="studyTitle"></strong><span>點下方筆畫，從起筆重播至收筆。朱色標出當筆。</span></header>
<div id="strip" role="group" aria-label="逐筆重播"></div></div>
<div id="text"></div>`
export const lookupControls=`<input type="search" id="query" placeholder="查字或字碼" aria-label="查字或字碼">
<label><input id="range" type="checkbox">選段</label>`
