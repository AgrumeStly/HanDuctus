import {Playback} from './playback.mjs'

const formats={
  album:['han-album',()=>import('./album.mjs')],
  scroll:['han-ductus',()=>import('../player/player.mjs')],
  rubbing:['luoshen-player',()=>import('../examples/luoshen/player.mjs')]
}

function scrollIndex(p,root){
  const u=p.ui
  const rows=p.whole.shown
  const query=root.querySelector('#query'), range=root.querySelector('#range')
  const text=root.querySelector('#text')
  let anchor,previousNote
  function highlight(){
    anchor=null
    range.checked=false
    const ids=new Set(p.requested[0]?p.selection.shown.map(g=>g.id):[])
    for(const b of text.querySelectorAll('button'))b.setAttribute('aria-pressed',ids.has(b.title))
  }
  function list(){
    const q=query.value.trim().toUpperCase()
    text.replaceChildren()
    let line,row
    for(const g of rows){
      if(q && g.text!==q && !g.id.includes(q))continue
      if(g.line!==line){
        line=g.line
        row=document.createElement('div')
        const label=document.createElement('span')
        label.textContent=g.id.slice(0,3)
        row.append(label)
        text.append(row)
      }
      const b=document.createElement('button')
      b.title=g.id
      b.disabled=g.role==='cancellation'
      b.textContent=b.disabled?'■':g.text
      b.onclick=()=>{
        if(!range.checked)return p.select(g.id)
        if(!anchor){
          anchor=g.id
          u.note.textContent='起點 '+anchor+' · 請選終點'
          return
        }
        p.select(...[anchor,g.id].sort())
      }
      row.append(b)
    }
    if(!row)text.textContent='查無字例'
    if(range.checked)u.note.textContent=previousNote
    highlight()
  }
  range.onchange=()=>{
    anchor=null
    if(range.checked)previousNote=u.note.textContent
    u.note.textContent=range.checked?'請依次選取首尾兩字':previousNote
  }
  query.oninput=list
  u.all.addEventListener('click',()=>{query.value='';list()})
  p.addEventListener('selectionchange',highlight)
  list()
}

export async function mount(container,w,from,source,mode="clean",to){
  const [tag,load]=formats[w.format]
  const playback=container.playback??=new Playback()
  const previous=playback.player
  const split=previous?.ui.compare.getAttribute('aria-pressed')!=='false'
  previous?.pause()
  if(!previous)container.textContent='正在載入圖版與筆路…'
  await load()
  const p=document.createElement(tag)
  p.setAttribute('artist',w.author)
  p.setAttribute('work',w.title)
  p.edition=w
  p.setAttribute('mode',mode)
  if(from&&to)p.setAttribute('to',to)
  p.dataset.source=w.clean&&mode==='clean'?new URL(w.clean.directory,source).href:source
  if(from)p.setAttribute('from',from)
  const scroll=w.format==='scroll'
  if(w.format==='rubbing'){
    const {bindRubbing}=await import('./rubbing.mjs')
    p.bindView=extras=>bindRubbing(p,w,source,extras)
  }
  p.hidden=true
  container.append(p)
  try{await p.ready}catch(error){p.remove();throw error}
  const root=p.shadowRoot
  const get=id=>root.getElementById(id)
  const panel=container.panel??=document.createElement('div')
  await new Promise(resolve=>{
    const style=document.createElement('link')
    style.rel='stylesheet'
    style.href=new URL('./reader.css',import.meta.url)
    style.onload=style.onerror=resolve
    root.append(style)
  })
  previous?.observer?.disconnect()
  previous?.remove()
  playback.attach(p,scroll?1000:1)
  panel.className='reader'
  panel.innerHTML=`
    <div class="tools"><div class="samples"></div><div class="options"></div></div>
    <div class="plates"></div>
    <div class="playback"></div>
    <div class="info"></div>
    <div class="extras"></div>
    <div class="lookup"><strong>釋文索引</strong></div>
    <div class="transcript"></div>`
  const slot=name=>panel.querySelector('.'+name)
  const move=(name,...nodes)=>slot(name).append(...nodes)
  root.append(panel)
  move('samples',get('all'))
  for(const [id,char,stroke] of w.samples){
    const b=document.createElement('button')
    b.textContent=[char,stroke].filter(Boolean).join(' · ')
    b.title=id
    b.onclick=async()=>{
      try{
        await p.select(id)
        const pass=stroke && p.lookup(id).strokes.find(s=>s.name===stroke)
        if(pass)await p.playStroke(pass.number)
        else await p.play()
      }catch(error){get('error').textContent=error.message}
    }
    move('samples',b)
  }
  for(const [key,label] of Object.entries({all:'全篇',toggle:'播放',replay:'重播',end:'終幀',clean:'純黑整理',ink:'原墨',compare:'對讀',svg:'匯出 SVG',png:'透明 PNG',first:'選取起點',last:'單字',zoom:'適合寬度'})){
    const el=get(key)
    ;(el.options?.[0]??el).textContent=label
  }
  get('original').querySelector('figcaption').textContent='來源圖版　·　自右向左'
  move('options',get('clean'),get('ink'),get('compare'),get('zoom'))
  move('plates',get('stage'))
  move('playback',get('transport'))
  if(get('id'))move('info',get('id'))
  move('info',get('note'),get('error'),get('availability'),get('exports'))
  if(scroll){
    slot('lookup').insertAdjacentHTML('beforeend','<input type="search" id="query" placeholder="查字或字碼" aria-label="查字或字碼"><label><input type="checkbox" id="range">選段</label>')
    slot('transcript').innerHTML='<div id="text"></div>'
    scrollIndex(p,root)
  }else{
    move('extras',get('study'))
    move('lookup',get('query'),get('range').parentElement)
    move('transcript',get('text'))
  }
  move('lookup',get('first'),get('last'))
  if(get('page'))move('lookup',get('page'),get('focus'))
  move('transcript',get('lines'),get('gaps'))
  const zoom=get('zoom')
  zoom.add(new Option('16×','16'))
  zoom.add(new Option('24×','24'))
  for(const mode of ['clean','ink'])get(mode).onclick=async()=>{
    try{
      const zoomValue=zoom.value
      await p.setMode(mode)
      if(scroll){zoom.value=zoomValue;p.focusArea()}
      const url=new URL(location.href)
      url.searchParams.set('mode',get('ink').getAttribute('aria-pressed')==='true'?'ink':'clean')
      history.replaceState(null,'',url)
    }catch(e){get('error').textContent=e.message}
  }
  if(scroll){
    const focus=()=>{
      if(p.singleId && zoom.value==='8' && p.clientWidth<680)zoom.value='24'
      p.focusArea()
    }
    p.addEventListener('selectionchange',focus)
    p.observer=new ResizeObserver(focus)
    p.observer.observe(p)
  }
  for(const el of root.children)if(!['STYLE','LINK'].includes(el.tagName)&&el!==panel)el.hidden=true
  if(!previous)container.firstChild.remove()
  p.hidden=false
  if(!split&&!get('original').hidden)get('compare').click()
  if(scroll){
    p.focusArea()
    if(p.roll)await p.seek(+get('seek').max)
  }
}
