import {blackPlan,drawBlack} from './black.mjs'
import {schedule} from './strokes.mjs'

// A thumbnail is a view of the same event map used by the live canvas.
// A shared crossing therefore appears in each stroke that passes through it.
export function studyStrip(player,g){
  const strip=player.$('strip')
  strip.replaceChildren()
  player.$('study').hidden=!g?.strokes.length
  if(!g?.strokes.length)return null
  const [x,y,w,h]=g.box
  const source=document.createElement('canvas')
  source.width=w;source.height=h
  const ctx=source.getContext('2d')
  if(g.layers)ctx.putImageData(drawBlack(g,blackPlan(g),g.duration),0,0)
  else ctx.drawImage(player.alpha,-x,-y)
  const composite=ctx.getImageData(0,0,w,h)
  const plan=g.layers?blackPlan(g):schedule(g,composite)
  for(const [index,s] of g.strokes.entries()){
    const button=document.createElement('button')
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    const tile=c.getContext('2d'),ink=tile.createImageData(w,h)
    if(g.layers){
      for(let i=3;i<ink.data.length;i+=4)ink.data[i]=composite.data[i]*.116
      const e=g.layers[index].events
      const mask=new Uint8Array(w*h)
      for(let k=0;k<e.length;k+=3){
        mask[e[k]]=Math.max(mask[e[k]],e[k+2])
        ink.data.set([153,43,21,mask[e[k]]],4*e[k])
      }
    }else for(const e of plan.events){
      const i=e.offset,active=e.owners.includes(index)
      ink.data[i-3]=active?153:30
      ink.data[i-2]=active?43:24
      ink.data[i-1]=active?21:20
      ink.data[i]=e.alpha*(active?1:.116)
    }
    tile.putImageData(ink,0,0)
    const title=s.number+'　'+s.name
    button.setAttribute('aria-label','重播第 '+s.number+' 筆 '+s.name)
    button.title=title+' · 按一下重播'
    button.append(c,document.createTextNode(title))
    button.onclick=()=>player.playStroke(s.number)
    strip.append(button)
  }
  return plan
}
