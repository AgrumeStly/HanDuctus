import {loadBlack,blackPlan,drawBlack} from './black.mjs'
import {measure,schedule,render} from './strokes.mjs'
import {studyStrip} from './study.mjs'
const defaultBase = new URL('../../works/luoshen/yuban/', import.meta.url)
const studyStyle=`<style id="studyStyle">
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
const studyPanel=`<div id="study" hidden>
<header><strong id="studyTitle"></strong><span>點下方筆畫，從起筆重播至收筆。朱色標出當筆。</span></header>
<div id="strip" role="group" aria-label="逐筆重播"></div></div>
<div id="text"></div>`
const lookupControls=`<input type="search" id="query" placeholder="查字或字碼" aria-label="查字或字碼">
<label><input id="range" type="checkbox">選段</label>`
const template=`
<style>
:host{display:block;--line:1px solid #c6c3b9;--red:#913823}
section{display:grid;grid-template-columns:1fr 1fr;gap:1.4vw}
figure{margin:0;min-width:0}
figcaption,.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 0;font:14px/1.65 system-ui}
figcaption{justify-content:space-between;color:#625f56;border-top:var(--line)}
canvas{display:block;width:100%;height:clamp(165px,39vw,52vh);object-fit:contain;background:#fffefa}
#source{background:#e6e4dd;cursor:zoom-in}
.row{border-bottom:var(--line);padding:10px 0}
a{color:var(--red);text-underline-offset:3px}button,select,input{font:inherit;color:inherit;accent-color:var(--red);box-sizing:border-box}
button,select,input[type=search]{background:transparent;border:var(--line);padding:5px 9px;cursor:pointer;border-radius:2px}
button:enabled:hover,button[aria-pressed=true],#toggle{background:var(--red);color:white}
button:disabled{opacity:.45;cursor:default}
input[type=range]{min-width:90px;flex:1}
input[type=search]{width:8em}
output{font-variant-numeric:tabular-nums}
#text{max-height:214px;overflow:auto;padding:10px 0;border-bottom:var(--line)}
#text button{font:21px/1.6 "Songti TC",SimSun,serif;border:none;padding:1px 5px}
#text span{font:12px system-ui;color:#736a60;padding-right:12px}
#text div{display:flex;flex-wrap:wrap;align-items:center}
#state{color:var(--red)}
@media(max-width:630px){.row{gap:5px;font-size:13px}button,select{padding:5px}#clock{width:100%}figcaption{font-size:12px}}
</style>
${studyStyle}
<section>
<figure><figcaption>校正拓片 <span>點字定位</span></figcaption><canvas id="source"></canvas></figure>
<figure><figcaption>推定筆路 <span id="current"></span></figcaption><canvas id="ink"></canvas></figure>
</section>
<div class="row"><span lang="ja">『洛神賦十三行』（東京大学総合図書館所蔵）を改変</span>
<a id="original" target="_blank" rel="noopener">館藏原圖 A006078 ↗</a></div>
<div class="row">
<button id="toggle">播放</button><button id="start">起筆</button><button id="end">終幀</button>
<select id="rate" aria-label="播放倍率">${[.25,.5,1,2,4].map(n=>'<option value="'+n+'" '+(n===1?'selected':'')+'>'+n+'×</option>').join('')}</select>
<input id="time" aria-label="時間" type="range" min="0" step="any"><output id="clock"></output>
</div>
<div class="row">
<button id="all">全篇</button>${lookupControls}
<button id="save">單字 PNG</button><span id="state"></span>
</div>
${studyPanel}`

class LuoshenPlayer extends HTMLElement{
  constructor(){
    super()
    this.attachShadow({mode:'open'})
    this.$=id=>this.shadowRoot.getElementById(id)
  }
  connectedCallback(){
    this.ready??=this.init().catch(e=>{this.shadowRoot.textContent='載入失敗 · '+e.message;throw e})
  }
  disconnectedCallback(){this.pause()}
  async loadEdition(base){
    this.repeatMark=this.edition ? this.edition.repeatMark : 'L05G09'
    const res=await fetch(new URL('index.json',base))
    if(!res.ok) throw Error('index.json '+res.status)
    const data=await res.json()
    const clean=new URL('.',base).pathname.endsWith('/clean/')
    if(clean)await loadBlack(data,base)
    const [image,alpha]=await Promise.all([data.image,data.alpha].map(async file=>{
      const img=new Image()
      img.crossOrigin='anonymous'
      img.src=new URL(file,base)
      await img.decode()
      return img
    }))
    const toOriginal=data.toOriginal
    this.markLabel='重文號（'+(data.glyphs.find(g=>g.id===this.repeatMark)?.char??'')+'）'
    const counts=new Map()
    const glyphs=data.glyphs.map((g,i)=>{
      counts.set(g.char,(counts.get(g.char)||0)+1)
      return {...measure(g),i,occurrence:counts.get(g.char)}
    })
    return {clean,image,alpha,toOriginal,glyphs}
  }
  async init(){
    const base=this.dataset.source || new URL('clean/',defaultBase)
    Object.assign(this,await this.loadEdition(base))
    if(this.bindView)this.bindView(studyStyle+studyPanel+lookupControls)
    else this.shadowRoot.innerHTML=template
    const $=this.$
    if(!this.bindView){
      if(this.clean){
        $('current').parentNode.firstChild.textContent='原拓輪廓純黑 · 推定筆路 '
        $('save').textContent='純黑字 PNG'
      }
      const source=this.edition?.source
      if(source)$('original').textContent='館藏原圖 '+source.accession+' ↗'
      $('original').href=new URL(this.clean?'source/A006078.jpg':source?.imageRef || 'source/A006078.jpg',base)
      $('start').onclick=()=>{this.pause();this.seek(0)}
    }
    this.ctx=$('ink').getContext('2d',{willReadFrequently:true})
    $('toggle').onclick=()=>this.frame?this.pause():this.play()
    $('time').oninput=()=>{this.pause();this.seek(+$('time').value)}
    $('end').onclick=()=>{this.pause();this.seek(this.duration)}
    $('save').onclick=()=>this.download()
    $('all').onclick=()=>{$('query').value='';this.list();this.select()}
    $('query').oninput=()=>this.list()
    $('range').onchange=()=>{this.anchor=null;this.describe()}
    $('source').onclick=e=>{
      const c=$('source'),s=Math.min(c.clientWidth/c.width,c.clientHeight/c.height)
      const x=(e.offsetX-c.clientWidth/2)/s+c.width/2+this.x
      const y=(e.offsetY-c.clientHeight/2)/s+c.height/2+this.y
      const g=this.selected.find(({box:[a,b,w,h]})=>x>=a&&x<a+w&&y>=b&&y<b+h)
      if(g)this.choose(g)
    }
    this.list()
    this.select(this.getAttribute('from'),this.getAttribute('to')||undefined)
    if(this.hasAttribute('autoplay'))this.play()
  }
  lookup(id){
    const g=this.glyphs.find(g=>g.id===id)
    if(!g)throw RangeError(id)
    return g
  }
  list(){
    const $=this.$, q=$('query').value.trim().toUpperCase()
    $('text').replaceChildren()
    let line,row
    for(const g of this.glyphs){
      if(q && g.char!==q && !g.id.includes(q))continue
      if(line!==g.id.split('G')[0]){
        line=g.id.split('G')[0]
        row=document.createElement('div')
        const label=document.createElement('span')
        label.textContent=line
        row.append(label)
        $('text').append(row)
      }
      const b=document.createElement('button')
      b.textContent=g.id===this.repeatMark?'〻':g.char
      b.title=g.id+' · 第 '+g.occurrence+' 次 · '+g.status+(g.id===this.repeatMark?' · '+this.markLabel:'')
      b.dataset.i=g.i
      b.onclick=()=>this.choose(g)
      row.append(b)
    }
    if(!row)$('text').textContent='查無字例'
    if(this.selected)this.describe()
  }
  choose(g){
    if(!this.$('range').checked)return this.select(g.id)
    if(!this.anchor){this.anchor=g;this.describe();return}
    this.select(this.anchor.id,g.id)
  }
  describe(){
    const a=this.selected[0],b=this.selected.at(-1)
    this.$('state').textContent=this.anchor?'起點 '+this.anchor.id+' · 請選終點':
      (a===b?a.id+'「'+(a.id===this.repeatMark?'〻':a.char)+'」第 '+a.occurrence+' 次':a.id+' – '+b.id+' · '+this.selected.length+' 個位置')+
      ' · '+[...new Set(this.selected.map(g=>g.status))].join('／')
    const state=this.$('state')

    if(this.gap)state.textContent=this.gap.id+' 缺位，連同鄰字展示 · '+state.textContent
    if(!this.anchor&&a===b&&a.review)state.textContent+=' · '+a.review+('　'+(a.strokeNote||a.note||''))
    if(this.selected.some(g=>g.char==='□'))state.textContent+=' · □ 缺位不可單獨提取'
    if(this.selected.some(g=>g.id===this.repeatMark))state.textContent+=' · 〻 '+this.markLabel
    if(this.selected.some(g=>!g.strokes.length&&g.char!=='□'))state.textContent+=' · 部分字僅顯示輪廓，筆路待核'
    for(const button of this.$('text').querySelectorAll('button')){
      const i=+button.dataset.i
      button.setAttribute('aria-pressed',this.anchor?i===this.anchor.i:!this.whole&&i>=a.i&&i<=b.i)
    }
  }
  select(from,to=from){
    const i=from?this.lookup(from).i:0,j=to?this.lookup(to).i:this.glyphs.length-1
    this.pause()
    this.anchor=null
    this.$('range').checked=false
    this.selected=this.glyphs.slice(Math.min(i,j),Math.max(i,j)+1)
    this.gap=i===j&&this.glyphs[i].char==='□'?this.glyphs[i]:null
    if(this.gap){
      const line=this.gap.id.slice(0,3)
      this.selected=this.glyphs.slice(Math.max(0,i-1),i+2).filter(g=>g.id.startsWith(line))
    }
    this.whole=this.selected.length===this.glyphs.length
    this.duration=0
    for(const g of this.selected){
      g.start=this.duration
      this.duration+=g.duration
    }
    const boxes=this.selected.map(g=>g.box)
    if(this.whole)boxes.push([0,0,this.image.width,this.image.height])
    this.x=Math.min(...boxes.map(b=>b[0]))
    this.y=Math.min(...boxes.map(b=>b[1]))
    for(const c of [this.$('source'),this.$('ink')]){
      c.width=Math.max(...boxes.map(b=>b[0]+b[2]))-this.x
      c.height=Math.max(...boxes.map(b=>b[1]+b[3]))-this.y
    }
    this.$('source').getContext('2d').drawImage(this.image,-this.x,-this.y)
    this.$('save').disabled=this.selected.length!==1||!['可獨立提取','近似提取'].includes(this.selected[0].status)
    this.$('time').max=this.duration
    const single=this.selected.length===1?this.selected[0]:null
    this.studyPlan=studyStrip(this,single)
    this.focusStroke=-1
    this.lastButton=null
    if(single)this.$('studyTitle').textContent=(single.id===this.repeatMark?'〻':single.char)+' · '+single.strokes.length+' 筆（推定）'
    this.active=-1
    this.describe()
    this.seek(this.duration)
    this.dispatchEvent(new Event('selectionchange'))
  }
  draw(g){
    const [x,y,w,h]=g.box
    if(g.layers){
      this.ctx.putImageData(drawBlack(g,blackPlan(g),g.duration,-1,this.ctx.getImageData(x-this.x,y-this.y,w,h)),x-this.x,y-this.y)
      return
    }
    this.ctx.drawImage(this.alpha,x,y,w,h,x-this.x,y-this.y,w,h)
  }
  seek(seconds,study=false){
    if(!study){this.focusStroke=-1;this.stopAt=null}
    if(!Number.isFinite(seconds))throw RangeError(seconds)
    const t=this.time=Math.min(this.duration,Math.max(0,seconds))
    const n=t===this.duration?this.selected.length:this.selected.findLastIndex(g=>g.start<=t)
    const c=this.ctx
    if(this.active!==n){
      if(this.active>n||this.active<0){
        c.clearRect(0,0,c.canvas.width,c.canvas.height)
        this.active=0
      }
      c.globalCompositeOperation='source-over'
      if(this.under && this.active<n && this.active>0){
        const [x,y]=this.selected[this.active].box
        c.putImageData(this.under,x-this.x,y-this.y)
      }
      for(let k=this.active;k<n;k++){
        const g=this.selected[k], [x,y,w,h]=g.box
        if(!g.layers)c.clearRect(x-this.x,y-this.y,w,h)
        this.draw(g)
      }
      this.active=n
      this.plan=null
      const next=this.selected[n]
      this.under=next?.layers?c.getImageData(next.box[0]-this.x,next.box[1]-this.y,...next.box.slice(2)):null
    }
    const g=this.selected[n]
    if(g?.layers){
      this.plan??=this.studyPlan||blackPlan(g)
      c.putImageData(drawBlack(g,this.plan,t-g.start,this.focusStroke,this.under),g.box[0]-this.x,g.box[1]-this.y)
    }else if(g && t>g.start && g.edges.length){
      const [x,y,w,h]=g.box
      if(!this.plan){
        this.draw(g)
        this.plan=this.studyPlan||schedule(g,c.getImageData(x-this.x,y-this.y,w,h))
      }
      c.putImageData(render(g,this.plan,t-g.start,this.focusStroke),x-this.x,y-this.y)
    }else if(g && t>g.start){
      const [x,y,w,h]=g.box
      c.clearRect(x-this.x,y-this.y,w,h)
      c.globalAlpha=(t-g.start)/g.duration
      this.draw(g)
      c.globalAlpha=1
    }else if(g){
      const [x,y,w,h]=g.box
      c.clearRect(x-this.x,y-this.y,w,h)
    }
    const local=g?t-g.start:0
    const pass=g?.strokes.findLast(s=>s.start<=local+1e-9)
    const digit=g?.id===this.repeatMark?'〻':g?.char
    this.$('current').textContent=g?g.id+'　'+(g.char==='□'?'□ 缺位':digit+(pass?' · '+pass.number+'/'+g.strokes.length+' '+pass.name:'')):'終幀'
    if(this.studyPlan){
      const button=pass?this.$('strip').children[pass.number-1]:null
      if(this.lastButton!==button){
        this.lastButton?.setAttribute('aria-pressed','false')
        button?.setAttribute('aria-pressed','true')
        if(button){
          const strip=this.$('strip'),a=button.getBoundingClientRect(),b=strip.getBoundingClientRect()
          if(a.left<b.left||a.right>b.right)strip.scrollLeft+=a.left-b.left-(b.width-a.width)/2
        }
        this.lastButton=button
      }
    }
    this.$('time').value=t
    const stamp=seconds=>new Date(seconds*1000).toISOString().slice(14,22)
    this.$('clock').textContent=stamp(t)+' / '+stamp(this.duration)
    if(t===this.duration)this.pause()
  }
  playStroke(number){
    if(this.selected.length!==1)throw RangeError('請先選取單字')
    const g=this.selected[0],pass=g.strokes[number-1]
    if(!Number.isInteger(number)||!pass)throw RangeError('無此筆畫')
    this.pause()
    this.focusStroke=number-1
    this.stopAt=(pass.end+(g.strokes[number]?.start??g.duration))/2
    this.seek(pass.start,true)
    this.play(true)
  }
  play(study=false){
    if(!study){this.stopAt=null;this.focusStroke=-1}
    if(this.frame)return
    if(this.time===this.duration)this.seek(0)
    let prev=performance.now()
    const tick=now=>{
      const limit=this.stopAt??this.duration
      this.seek(Math.min(limit,this.time+Math.max(0,now-prev)*Number(this.$('rate').value)/1000),study)
      if(this.time>=limit)this.pause()
      prev=now
      if(this.frame)this.frame=requestAnimationFrame(tick)
    }
    this.frame=requestAnimationFrame(tick)
    this.$('toggle').textContent='暫停'
  }
  pause(){
    cancelAnimationFrame(this.frame)
    this.frame=null
    if(this.$('toggle'))this.$('toggle').textContent='播放'
  }
  download(){
    if(this.$('save').disabled)return
    const g=this.selected[0], [x,y,w,h]=g.box
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    if(g.layers)canvas.getContext('2d').putImageData(drawBlack(g,blackPlan(g),g.duration),0,0)
    else canvas.getContext('2d').drawImage(this.alpha,-x,-y)
    const a=document.createElement('a')
    a.href=canvas.toDataURL()
    a.download=[this.edition?.author??'王獻之',this.edition?.title??'洛神賦十三行',this.edition?[this.edition.source.collection,this.edition.source.identifier??this.edition.source.accession,'改変'].join('-'):'東京大学総合図書館所蔵-A006078-改変',g.id,g.char,this.clean?'原拓輪廓純黑':g.status].join('-')+'.png'
    a.click()
  }
}
customElements.define('luoshen-player',LuoshenPlayer)
