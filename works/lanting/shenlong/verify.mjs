import fs from 'node:fs'
import assert from 'node:assert/strict'
import {buildIndex} from '../../../experiments/lanting/index/model.mjs'
import engine from '../../../experiments/lanting/ink/ink.js'
import {assertSource,connect} from '../../../examples/lanting/bridge.mjs'
const read = f => JSON.parse(fs.readFileSync(f,'utf8'))
const source = read('source.json')
const index = buildIndex(read('index.json'))
const whole = index.handoff()
const ink = read('ink.json')
for (const s of [whole.source,ink.source]) assertSource(s,source)
const select = await connect(whole,ink,engine)
const {manifest,load} = select(whole)
const roll = engine.timeline(manifest,load)
const [width,height] = source.imageSize
const expected = new Uint8ClampedArray(4*width*height)
for(const line of ink.lines) {
  const [x,y,w] = line.box
  for(let i=0;i<line.rgba.length;i+=4) if(line.rgba[i+3]){
    const k=4*((y+Math.floor(i/4/w))*width+x+i/4%w)
    expected.set(line.rgba.slice(i,i+4),k)
  }
}
for (const t of [0,120,430,12345,roll.durationMs,30000,0,roll.durationMs]){
  await roll.seek(t)
  if(t===0) assert(!roll.frame.some(Boolean))
  if(t===roll.durationMs) assert(roll.frame.every((v,i)=>v===expected[i]),'full frame differs from tiles')
}
// Sample each contact every 4 ms and test that the pair's shared pixels
// never appear before their onset or disappear on the way to the final state.
for (const step of whole.steps.filter(s=>s.owners.length>1)){
  const tile=ink.lines.find(l=>l.id===step.renderLineId)
  const samples=tile.segments.find(s=>s.id===step.segmentId).samples
  const [x,y,w]=tile.box
  const start=step.points[0][2], end=step.points.at(-1)[2]
  const prev=new Uint8Array(samples.length/4)
  for(let t=start;t<end+4;t+=4){
    await roll.seek(t)
    for(let i=0;i<samples.length;i+=4){
      const p=samples[i]
      const a=roll.frame[4*((y+Math.floor(p/w))*width+x+p%w)+3]
      assert(a>=prev[i/4])
      if(t<=samples[i+1]) assert.equal(a,0)
      if(t>=samples[i+2]) assert.equal(a,samples[i+3])
      prev[i/4]=a
    }
  }
}
for (const g of whole.shown) {
  const p = index.plan(g.id)
  assert(p.steps.length && p.status===g.status)
  if (p.status==='connected-only') assert.equal(p.shown.length,2)
  if (p.status!=='independent'||g.id==='L01G01'){
    const part=select(p)
    const r=engine.timeline(part.manifest,part.load)
    await r.seek(r.durationMs)
    assert(r.frame.some(Boolean))
  }
}
const range=index.plan('L01G13','L02G01')
assert.equal(range.shown.length,2)
const part=select(range)
const r=engine.timeline(part.manifest,part.load)
await r.seek(r.durationMs)
console.log({lines:whole.lines.length, entries:whole.shown.length, zhi:index.lookup('之').length,segments:whole.steps.length, duration:roll.durationMs, pending:whole.pendingLines.length})

// Capture decoded C engine RGBA at each release and at both visits to a crossing.
import {spawnSync} from 'node:child_process'
const proof={opening:[],crossings:[]}
async function crop(box,t){
  await roll.seek(t)
  const [x,y,w,h]=box, data=Buffer.alloc(w*h*4)
  for(let j=0;j<h;j++){
    const k=4*((y+j)*width+x)
    data.set(roll.frame.subarray(k,k+w*4),4*j*w)
  }
  return [t,data.toString('hex')]
}
for(const g of whole.shown.slice(0,4)){
  const frames=[],steps=index.plan(g.id).steps
  for(const [i,s] of steps.entries()){
    const end=s.points.at(-1)[2]
    frames.push(await crop(g.box,end))
    if(i+1<steps.length){
      const next=steps[i+1].points[0][2]
      assert(next>end)
      assert.equal((await crop(g.box,next))[1],frames.at(-1)[1],'ink during pen lift')
    }
  }
  proof.opening.push({box:g.box,frames})
}
const firstLine=ink.lines[0]
const [ox,oy,stride]=firstLine.box
for(const [x,y,laterX,laterY,ids] of [
  [3969,105,4015,124,['L01G01S03','L01G01S03']],
  [3977,312,4022,340,['L01G03S01','L01G03S02']],
  [3987,412,3990,478,['L01G04S03','L01G04S06']],
  [3987,444,3990,478,['L01G04S05','L01G04S06']]
]){
  const pixel=(y-oy)*stride+x-ox
  const hits=[]
  for(const {id,samples} of firstLine.segments){
    for(let i=0;i<samples.length;i+=4)
      if(samples[i]===pixel)hits.push([id,...samples.slice(i+1,i+4)])
  }
  assert.deepEqual(hits.map(h=>h[0]),ids)
  const [[,start,end,a],[,again,finish,b]]=hits
  assert(end<again && a>0 && b>0)
  const frames=[],box=[x-21,y-21,43,43]
  const at=(x,y)=>roll.frame[4*(y*width+x)+3]
  for(const t of [start,Math.floor((start+end)/2),end,again,Math.floor((again+finish)/2),finish]){
    frames.push(await crop(box,t))
    assert.equal(at(laterX,laterY),0)
    const v=at(x,y)
    if(t===start)assert.equal(v,0)
    else if(t<end)assert(v>0&&v<a)
    else if(t<=again)assert.equal(v,a)
    else if(t<finish)assert(v>a&&v<a+b)
    else assert.equal(v,a+b)
  }
  for(const [t,data] of frames.slice().reverse())assert.equal((await crop(box,t))[1],data)
  proof.crossings.push({box,frames})
  console.log(x,y,hits)
}
const rendered=spawnSync('python',['-B','proof.py'],{input:JSON.stringify(proof),encoding:'utf8'})
assert.equal(rendered.status,0,rendered.stderr)

