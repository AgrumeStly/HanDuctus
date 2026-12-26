import fs from 'node:fs'
import zlib from 'node:zlib'
import {measure,schedule} from './source-schedule.mjs'
const p=new URL('./package/',import.meta.url)
const doc=JSON.parse(fs.readFileSync(new URL('index.json',p)))
const tailOwners=JSON.parse(fs.readFileSync(new URL('tail-owners.json',p)))
const alpha=fs.readFileSync(new URL('alpha.raw',p))
if (alpha.length!==doc.width*doc.height)throw Error('alpha length')
let total=0,overlap=0,multi=0,passes=0,repeat=0,missing=0
let result={schema:1,width:doc.width,height:doc.height,encoding:'events per stroke: triples local index, normalized time (0..65535), alpha (0..255); multiple visits retained, even where already black',glyphs:{}}
for (const g0 of doc.glyphs){
 const [x,y,w,h]=g0.box
 if(!g0.paths.length){missing++; result.glyphs[g0.id]={box:g0.box,strokes:[]};continue}
 const g=measure(g0)
 const data=new Uint8ClampedArray(w*h*4)
 const own=fs.readFileSync(new URL('raw/'+g.id+'.raw',p));if(own.length!==w*h)throw Error(g.id+' bad raw');for(let i=0;i<w*h;i++)data[4*i+3]=own[i]
 const {events}=schedule(g,{data})
 const strokes=g.strokes.map(s=>({...s,events:[]}))
 let count=0,ov=0,mt=0
 const target=new Map()
 for(const [xx,yy,n] of tailOwners[g.id]||[]){
   const ii=(yy-y)*w+xx-x
   if(!target.has(ii))target.set(ii,new Set())
   target.get(ii).add(n)
 }
 for(const e of events){
  if(!e.visits.length||e.visits.length!==e.owners.length)throw Error(g.id)
  const j=(e.offset-3)/4
  // For a recovered, visually assigned source pixel prefer its explicitly
  // reviewed passage, not a nearby unrelated stroke due to a hard crop.
  if(target.has(j)){
    const targets=target.get(j)
    let visits=[],owners=[]
    for(let k=0;k<e.owners.length;k++)if(targets.has(e.owners[k])){owners.push(e.owners[k]);visits.push(e.visits[k])}
    for(const n of targets)if(!owners.includes(n)){
      const px=x+j%w+.5,py=y+Math.floor(j/w)+.5
      let best=Infinity,time=0
      for(const ed of g.edges)if(ed.stroke===n){
        const u=Math.max(0,Math.min(1,((px-ed.a[0])*ed.dx+(py-ed.a[1])*ed.dy)/ed.len2))
        const d=(px-ed.a[0]-u*ed.dx)**2+(py-ed.a[1]-u*ed.dy)**2
        if(d<best){best=d;time=(ed.t+u*ed.dt)/g.total}
      }
      if(best===Infinity)throw Error('unassigned recovered pixel '+g.id)
      owners.push(n);visits.push(time)
    }
    e.owners=owners;e.visits=visits
  }
  let owners=new Set(e.owners)
  for(let k=0;k<e.visits.length;k++){
   const n=e.owners[k],time=Math.max(0,Math.min(65535,Math.round(e.visits[k]*65535)))
   if(!strokes[n])throw Error('owner '+g.id)
   strokes[n].events.push(j,time,e.alpha)
  }
  if(owners.size>1)ov++
  if(owners.size>2)mt++
  if(e.owners.length>owners.size)repeat+=e.owners.length-owners.size
  count+=e.owners.length
 }
 for(let i=0;i<w*h;i++)if(data[4*i+3])total++
 overlap+=ov;multi+=mt;passes+=count
 result.glyphs[g.id]={box:g.box,duration:g.duration,strokes}
}
fs.writeFileSync(new URL('stroke-visits.json.gz',p),zlib.gzipSync(Buffer.from(JSON.stringify(result)),{level:9}))
fs.writeFileSync(new URL('visits-summary.json',p),JSON.stringify({glyphs:doc.glyphs.length,missing,totalInkPixels:total,overlapPixels:overlap,threeOrMorePixels:multi,totalVisits:passes,sameStrokeRepeatVisits:repeat,strokeCount:Object.values(result.glyphs).reduce((a,g)=>a+g.strokes.length,0)},null,2))
console.log(fs.readFileSync(new URL('visits-summary.json',p),'utf8'))
