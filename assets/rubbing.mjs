import {view} from '../player/view.mjs'

// Bind the rubbing renderer to the same view as the manuscript renderer.
export function bindPlate(p,extras){
  const root=p.shadowRoot
  root.innerHTML=view+extras
  const u=Object.fromEntries([...root.querySelectorAll('[id]')].map(el=>[el.id,el]))
  p.ui=u
  const ink=u.animation.querySelector('canvas')
  ink.id='inkCanvas'
  const plate=document.createElement('canvas')
  plate.id='source'
  plate.setAttribute('aria-label','來源圖版，點字定位')
  u.original.querySelector('img').replaceWith(plate)
  const current=document.createElement('span')
  current.id='current'
  u.animation.querySelector('figcaption').append(current)
  Object.assign(u,{inkCanvas:ink,source:plate,current})
  const aliases={ink,current,get time(){return u.seek},save:u.png,state:u.note}
  p.$=id=>aliases[id]??root.getElementById(id)
  u.blank.hidden=true
  u.animation.hidden=false
  for(const el of [u.clean,u.ink,u.compare,u.zoom,u.transport,u.all,u.first])el.disabled=false
  u.seek.step='any'
  u.seek.setAttribute('aria-label','播放時間，秒')
  u.rate.replaceChildren(...[.25,.5,1,2,4].map(r=>new Option(r+'×',r,false,r===1)))
  u.first.onchange=()=>p.select(u.first.value||undefined)
  u.last.onchange=()=>p.select(u.first.value,u.last.value||u.first.value)
  const lines=new Map()
  for(const g of p.glyphs){
    const line=g.id.replace(/G\d+$/,'')
    if(!lines.has(line))lines.set(line,[])
    lines.get(line).push(g.id)
    for(const el of [u.first,u.last])el.add(new Option(g.id+'　'+(g.id===p.repeatMark?'〻':g.char),g.id))
  }
  for(const [line,ids] of lines){
    const b=document.createElement('button')
    b.textContent=line.replace(/^L/,'')
    b.dataset.line=line
    b.onclick=()=>p.select(ids[0],ids.at(-1))
    u.lines.append(b)
  }
  const panes=[...root.querySelectorAll('.pane')]
  for(const pane of panes)pane.onscroll=()=>{
    const other=panes.find(el=>el!==pane)
    if(other.clientWidth&&pane.clientWidth){
      other.scrollTop=pane.scrollTop
      other.scrollLeft=pane.scrollLeft
    }
  }
  function compare(on){
    u.stage.classList.toggle('split',on)
    u.original.hidden=!on
    u.compare.setAttribute('aria-pressed',on)
  }
  compare(true)
  u.compare.onclick=()=>compare(u.original.hidden)
  u.zoom.onchange=()=>{
    u.stage.classList.toggle('fit',u.zoom.value==='1')
    for(const pane of panes)pane.firstElementChild.style.width=Number(u.zoom.value)*100+'%'
  }
  return {u,panes,current}
}

export function bindRubbing(p,w,source,extras){
  const {u,panes,current}=bindPlate(p,extras)
  function sync(){
    const first=p.gap??p.selected[0],last=p.gap??p.selected.at(-1)
    u.first.value=p.whole?'':first.id
    u.last.value=p.whole||first===last?'':last.id
    u.last.disabled=p.whole
    for(const opt of u.last.options)opt.disabled=opt.index>0&&opt.index<=u.first.selectedIndex
    u.all.setAttribute('aria-pressed',p.whole)
    for(const b of u.lines.children){
      const line='L'+b.textContent
      b.setAttribute('aria-pressed',!p.whole&&first.id.startsWith(line)&&last.id.startsWith(line))
    }
    u.clean.setAttribute('aria-pressed',p.clean)
    u.ink.setAttribute('aria-pressed',!p.clean)
    u.animation.classList.toggle('black',p.clean)
    u.animation.querySelector('figcaption').replaceChildren('推定筆路 · '+(p.clean?'純黑整理':'原墨')+'　',current)
    u.svg.disabled=!p.clean||u.png.disabled
    u.exportHint.textContent=u.png.disabled?'選取單字後可匯出。':p.clean?'匯出字例 · '+first.id:'原拓墨層 · '+first.id
    for(const pane of panes)pane.scrollTo(0,0)
    u.zoom.value='1'
    u.zoom.onchange()
  }
  p.addEventListener('selectionchange',sync)
  let atlas
  u.svg.onclick=async()=>{
    const id=p.selected[0].id
    try{
      atlas??=await fetch(new URL(w.clean.directory+'glyphs.json',source)).then(r=>r.json())
      const {box,d}=atlas.glyphs[id]
      saveOutline(w,id,box,d)
    }catch(e){u.error.textContent=e.message}
  }
  const cache=new Map([[p.clean,{clean:p.clean,image:p.image,alpha:p.alpha,glyphs:p.glyphs,toOriginal:p.toOriginal}]])
  p.setMode=async mode=>{
    const clean=mode==='clean'
    if(clean===p.clean)return
    u.clean.disabled=u.ink.disabled=true
    u.availability.textContent='載入中…'
    try{
      if(!cache.has(clean))cache.set(clean,await p.loadEdition(clean?new URL(w.clean.directory,source):source))
      const playing=p.playback?.playing??!!p.frame,progress=p.time/p.duration,focus=p.focusStroke
      const ids=p.whole?[]:p.gap?[p.gap.id]:[p.selected[0].id,p.selected.at(-1).id]
      const zoom=u.zoom.value
      const {scrollLeft,scrollTop}=panes[1]
      Object.assign(p,cache.get(clean))
      p.select(...ids)
      u.zoom.value=zoom
      u.zoom.onchange()
      for(const pane of panes)pane.scrollTo(scrollLeft,scrollTop)
      p.seek(progress*p.duration)
      if(playing&&focus>=0&&p.selected[0].strokes[focus])p.playStroke(focus+1)
      else if(playing)p.play()
      u.error.textContent=''
    }finally{
      u.availability.textContent=''
      u.clean.disabled=u.ink.disabled=false
    }
  }
}

export function saveOutline(w,id,box,d){
  if(!d)throw Error('無單字輪廓')
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('xmlns',svg.namespaceURI)
  svg.setAttribute('viewBox',box.join(' '))
  const path=document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',d)
  path.setAttribute('fill-rule','evenodd')
  svg.append(path)
  const a=document.createElement('a')
  a.download=[w.author,w.title,w.source.collection,w.source.accession,'改変',id].join('-')+'.svg'
  a.href=URL.createObjectURL(new Blob([svg.outerHTML],{type:'image/svg+xml'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
