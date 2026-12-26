import fs from 'node:fs'
import zlib from 'node:zlib'
import {renderClean,completedStroke} from './replay-clean.mjs'
const dir=fs.existsSync(new URL('./package/alpha.raw',import.meta.url))?'./package/':'./'
const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(dir+'stroke-visits.json.gz',import.meta.url))))
const original=fs.readFileSync(new URL(dir+'alpha.raw',import.meta.url))
let checks=0,strokeChecks=0
for(const [id,g] of Object.entries(data.glyphs)){
 const [x,y,w,h]=g.box
 const start=renderClean(g,0),end=renderClean(g,g.duration+1);const raw=g.strokes.length?fs.readFileSync(new URL(dir+'raw/'+id+'.raw',import.meta.url)):new Uint8Array(w*h)
 for(let i=0;i<w*h;i++){
  if(start.data[4*i+3]!==0)throw Error(id+' start')
  if(end.data[4*i+3]!==raw[i])throw Error(id+' end')
 }
 checks+=2
 for(let s=0;s<g.strokes.length;s++){
   const img=completedStroke(g,s)
   if(!img.data.some(a=>a))throw Error(id+' empty stroke')
   strokeChecks++
 }
}
console.log({initialFinalFrames:checks,strokeChecks})
