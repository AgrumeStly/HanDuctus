import {unpack,decode} from './packed.mjs'
import {bindPlate,saveOutline} from './rubbing.mjs'
import {studyStyle,studyPanel,lookupControls} from '../player/study-view.mjs'

class AlbumPlayer extends HTMLElement{
  connectedCallback(){this.ready??=initialize(this,this.edition,this.dataset.source)}
  disconnectedCallback(){this.cancelLoad?.();this.pause?.()}
}
customElements.define('han-album',AlbumPlayer)

async function initialize(p,work,base){
  const [index,renderer]=await Promise.all([
    fetch(base+'index.json').then(r=>r.json()),import(base+'replay.mjs')
  ])
  p.attachShadow({mode:'open'})
  p.glyphs=index.glyphs
  const {u,panes,current}=bindPlate(p,studyStyle+studyPanel+lookupControls+`
    <select id="page" aria-label="選頁"></select>
    <button id="focus" aria-pressed="false">標示當前筆段</button>
    <span id="id"></span>`)
  u.animation.querySelector('figcaption').replaceChildren('推定筆路 · 純黑整理　',current)
  u.animation.classList.add('black')
  u.clean.setAttribute('aria-pressed','true')
  u.ink.disabled=true
  u.ink.setAttribute('aria-pressed','false')
  u.ink.title='本版僅有純黑動畫，原圖請用對讀'
  u.availability.innerHTML='<a href="'+base+'edition.json">版本與待核記錄 ↗</a>'
  u.lines.classList.add('album-lines')
  const by=new Map(index.glyphs.map(g=>[g.id,g]))
  const order=index.readingOrder.map(id=>by.get(id))
  const pages=new Map(index.pages.map(p=>[p.id,p]))
  const buttons=new Map()
  const ctx=u.inkCanvas.getContext('2d',{willReadFrequently:true})
  const source=u.source.getContext('2d')
  let sequence, duration, time, study=-1, generation=0, loaded, active, painted, box, anchor, pending
  p.cancelLoad=()=>{generation++}
  const pressed=b=>b.getAttribute('aria-pressed')==='true'
  function fail(error){p.pause();u.error.textContent=error.message}
  async function load(page){
    const image=new Image()
    image.src=base+page.source
    const r=await fetch(base+page.id+(work.packed?'.bin':'.gz'))
    if(!r.ok)throw Error(page.id)
    const data=await unpack(r)
    const events=work.packed?decode(await data.arrayBuffer()):await data.json()
    await image.decode()
    return {page,image,events}
  }
  // Keep completed glyphs separate. Rewinding must remove all later visits.
  function union(result,g,highlight){
    const [x,y,w,h]=g.cropBox
    const dx=x-box[0],dy=y-box[1]
    const tile=ctx.getImageData(dx,dy,w,h)
    for(let i=0;i<w*h;i++){
      const offset=4*i
      tile.data[offset+3]=Math.max(tile.data[offset+3],result.data[offset+3])
      if(highlight && result.focus?.[i])tile.data[offset]=170
    }
    ctx.putImageData(tile,dx,dy)
  }
  function draw(row,t,focused=false){
    const g=row.g
    if(g.gap)return
    const e=loaded.events[g.id]
    const k=study>=0?study:focused?e.strokes.findIndex(s=>t>=s.start*e.duration && t<s.end*e.duration):-1
    if(focused&&sequence.length===1){
      for(const b of u.strip.children)b.setAttribute('aria-pressed',Number(b.dataset.index)===k)
    }
    if(focused)u.current.textContent=k<0?(time===duration?'終幀':''):(k+1)+'/'+e.strokes.length
    union(renderer.renderGlyph(e,t,(pressed(u.focus)||study>=0)?k:-1),g,(pressed(u.focus)||study>=0)&&k>=0)
  }
  async function seek(seconds,studying=false){
    if(!studying)study=-1
    const token=++generation
    time=Math.max(0,Math.min(duration,seconds))
    const i=sequence.findIndex((r,k)=>time<r.end||k===sequence.length-1)
    const row=sequence[i],g=row.g
    if(loaded?.page.id!==g.page){
      u.note.textContent='正在讀取 '+g.page
      if(pending?.id!==g.page)pending={id:g.page,result:load(pages.get(g.page))}
      const request=pending
      let next
      try{next=await request.result}
      catch(error){if(token===generation)throw error;return}
      finally{if(pending===request)pending=null}
      if(token!==generation)return
      loaded=next
      active=null
    }
    if(active!==row){
      const advance=active && active===sequence[i-1] && active.g.page===g.page
      box=sequence.length===1?g.cropBox:[0,0,...loaded.page.size]
      const [x,y,w,h]=box
      if(advance){
        ctx.putImageData(painted,active.g.cropBox[0],active.g.cropBox[1])
        draw(active,active.g.duration)
      }else{
        for(const c of [u.source,u.inkCanvas]){c.width=w;c.height=h}
        const sx=loaded.image.naturalWidth/loaded.page.size[0]
        const sy=loaded.image.naturalHeight/loaded.page.size[1]
        const crop=sequence.length===1 && g.nativeCropBox
        source.drawImage(loaded.image,...(crop||[x*sx,y*sy,w*sx,h*sy]),0,0,w,h)
      }
      u.page.value=g.page
      if(sequence.length===1&&!g.gap)showStudy(g)
      for(const button of u.lines.children)button.classList.toggle('active',button.dataset.line===g.id.replace(/G\d+$/,''))
      u.id.textContent=g.id+'　'+(g.char||'□')
      u.current.textContent=g.gap?'缺位':''
      u.note.textContent=g.gap?'缺位或留白，無補畫':[
        g.canonical?.role==='cancelledByAuthor'?'原作勾銷，保留原位':'',
        g.status==='partialVisible'?'殘損部分保留':'',
        g.strokeStatus==='inferredNeedsReview'?'筆段待核':'',
        g.empty.length?'透明筆段待核 '+g.empty.join('、'):'',
        '依圖版推定，非實際運筆記錄'
      ].filter(Boolean).join(' · ')
      if(sequence.length>1&&!advance){
        for(let k=0;k<i;k++)if(sequence[k].g.page===g.page)draw(sequence[k],sequence[k].g.duration)
      }
      const [gx,gy,gw,gh]=g.cropBox
      painted=ctx.getImageData(gx-x,gy-y,gw,gh)
      active=row
    }
    ctx.putImageData(painted,g.cropBox[0]-box[0],g.cropBox[1]-box[1])
    draw(row,time===duration?g.duration:time-row.start,true)
    u.seek.value=time
    p.playback?.update()
    u.transport.disabled=g.gap&&sequence.length===1
  }
  function showStudy(g){
    const event=loaded.events[g.id]
    u.study.hidden=false
    u.studyTitle.textContent=g.char+' · '+event.strokes.length+' 筆（推定）'
    const tile=document.createElement('canvas')
    tile.width=g.cropBox[2];tile.height=g.cropBox[3]
    const context=tile.getContext('2d')
    const full=renderer.renderGlyph(event,event.duration)
    for(const [i,stroke] of event.strokes.entries()){
      const button=document.createElement('button')
      const canvas=document.createElement('canvas')
      const layer=renderer.independentStroke(event,i)
      for(let j=3;j<layer.data.length;j+=4){
        if(layer.data[j])layer.data[j-3]=153
        else layer.data[j]=full.data[j]*.116
      }
      context.putImageData(new ImageData(layer.data,tile.width,tile.height),0,0)
      canvas.width=canvas.height=148
      const scale=148/Math.max(tile.width,tile.height)
      const w=tile.width*scale,h=tile.height*scale
      canvas.getContext('2d').drawImage(tile,(148-w)/2,(148-h)/2,w,h)
      button.dataset.index=i
      button.disabled=!stroke.events.length
      button.append(canvas,document.createTextNode((i+1)+'　'+(button.disabled?'待核':stroke.name)))
      button.onclick=()=>p.playStroke(i+1).catch(fail)
      u.strip.append(button)
    }
  }
  p.playStroke=async number=>{
    const event=loaded.events[active.g.id],stroke=event.strokes[number-1]
    if(sequence.length!==1||!stroke?.events.length)throw Error('無可用筆段')
    p.pause()
    study=number-1
    await seek(stroke.start*event.duration,true)
    await p.playback.play({study:true,stopAt:stroke.end*event.duration})
  }
  async function select(rows){
    p.pause()
    if(!rows.length)throw Error('無此字位')
    active=null
    anchor=null
    u.range.checked=false
    u.strip.replaceChildren()
    u.study.hidden=true
    u.error.textContent=''
    const whole=rows===order,first=rows[0],last=rows.at(-1)
    u.first.value=whole?'':first.id
    u.last.value=whole||first===last?'':last.id
    u.last.disabled=whole
    u.all.setAttribute('aria-pressed',whole)
    u.png.disabled=u.svg.disabled=rows.length!==1||first.gap
    u.exportHint.textContent=u.png.disabled?'選取單字後可匯出。':'匯出字例 · '+first.id+' · 分離狀態待核'
    for(const pane of panes)pane.scrollTo(0,0)
    u.zoom.value='1'
    u.zoom.onchange()
    duration=0
    sequence=rows.map(g=>{
      const start=duration
      duration+=g.gap?0.2:g.duration
      return {g,start,end:duration}
    })
    u.seek.max=duration
    u.transport.disabled=true
    for(const b of buttons.values())b.setAttribute('aria-pressed','false')
    if(rows.length<order.length)for(const g of rows)buttons.get(g.id).setAttribute('aria-pressed','true')
    await seek(rows.length===1?duration:0)
    p.dispatchEvent(new Event('selectionchange'))
  }
  function range(a,b){
    const i=order.indexOf(a),j=order.indexOf(b)
    if(!a||!b)return []
    if(i<0||j<0){
      // Some editions omit blank cells from the reading order.
      const start=index.glyphs.indexOf(a),end=index.glyphs.indexOf(b)
      return index.glyphs.slice(Math.min(start,end),Math.max(start,end)+1)
    }
    return order.slice(Math.min(i,j),Math.max(i,j)+1)
  }
  u.page.add(new Option('選頁','',true,true))
  for(const p of pages.values())u.page.add(new Option(p.id,p.id))
  u.page.onchange=()=>select(u.page.value?order.filter(g=>g.page===u.page.value):order).catch(fail)
  p.select=(a,b=a)=>select(a?range(by.get(a),by.get(b)):order)
  p.lookup=id=>by.get(id)
  p.pause=()=>p.playback?.pause()
  p.play=()=>p.playback.play()
  p.seek=seek
  p.setMode=async mode=>{
    if(mode!=='clean')throw Error(u.ink.title)
  }
  u.all.onclick=()=>{u.query.value='';u.query.oninput();p.select().catch(fail)}
  u.source.onclick=event=>{
    if(!box)return
    const c=u.source,s=Math.min(c.clientWidth/c.width,c.clientHeight/c.height)
    const x=(event.offsetX-c.clientWidth/2)/s+c.width/2+box[0]
    const y=(event.offsetY-c.clientHeight/2)/s+c.height/2+box[1]
    const row=sequence.find(({g})=>{
      const [a,b,w,h]=g.sourceBox
      return g.page===loaded.page.id&&x>=a&&x<a+w&&y>=b&&y<b+h
    })
    if(row)buttons.get(row.g.id).click()
  }
  u.png.onclick=()=>{
    const g=active.g,a=document.createElement('a')
    if(work.packed){
      const e=loaded.events[g.id],tile=document.createElement('canvas')
      const result=renderer.renderGlyph(e,e.duration)
      tile.width=result.width;tile.height=result.height
      tile.getContext('2d').putImageData(new ImageData(result.data,tile.width,tile.height),0,0)
      a.href=tile.toDataURL()
    }else a.href=base+g.id+'.png'
    a.download=[work.author,work.title,work.edition,'改作',g.id].join('-')+'.png'
    a.click()
  }
  u.svg.onclick=async()=>{
    try{
      const g=active.g
      const response=await fetch(base+g.page+(work.packed?'.svg.bin':'.vectors.json'))
      if(!response.ok)throw Error('此版本未安裝字例輪廓')
      const data=work.packed?await unpack(response):response
      const {cropBox,d}=(await data.json())[g.id]
      saveOutline(work,g.id,cropBox,d)
    }catch(e){u.error.textContent=e.message}
  }
  u.focus.onclick=()=>{
    u.focus.setAttribute('aria-pressed',!pressed(u.focus))
    p.pause();seek(time).catch(fail)
  }
  let line,group
  for(const g of index.glyphs){
    const label=g.id.replace(/G\d+$/,'')
    if(line!==label){
      line=label
      group=document.createElement('div')
      const span=document.createElement('span')
      span.textContent=line
      group.append(span)
      u.text.append(group)
    }
    const b=document.createElement('button')
    b.title=g.id
    b.textContent=g.char||'□'
    b.classList.toggle('gap',g.gap)
    buttons.set(g.id,b)
    b.onclick=()=>{
      if(u.range.checked&&!anchor){anchor=g;u.note.textContent='已選 '+g.id+'，請選末字';return}
      select(anchor?range(anchor,g):[g]).catch(fail)
      anchor=null
      u.range.checked=false
    }
    group.append(b)
  }
  u.range.onchange=()=>{anchor=null}
  u.query.oninput=()=>{
    const q=u.query.value.trim().toUpperCase()
    for(const [id,b] of buttons)b.hidden=!!q&&!id.includes(q)&&!b.textContent.includes(q)
    for(const line of u.text.children)line.hidden=!line.querySelector('button:not([hidden])')
  }
  await p.select(p.getAttribute('from'),p.getAttribute('to')||undefined)
}
