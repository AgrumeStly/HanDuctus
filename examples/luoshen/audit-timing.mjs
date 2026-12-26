import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const root=new URL('../../works/luoshen/yuban/',import.meta.url)
const read=name=>fs.readFileSync(new URL('clean/'+name,root))
const {glyphs}=JSON.parse(gunzipSync(read('stroke-visits.json.gz')))
const updates={},rows=[],report=[]
const decisions=new Map(read('../timing-review/decisions.txt').toString().trim().split(/\r?\n/).map(line=>{
  const [key,action,note]=line.split(' ')
  assert(note && ['接','留'].includes(action))
  return [key,{action,note}]
}))
const baseline=JSON.parse(read('../timing-review/before.json'))
const groupsForStroke=[]
function review(id,char,s,g){
  const key=id+'-'+s.number
  const decision=decisions.get(key)
  assert.equal(Boolean(decision),groupsForStroke.length>0,key)
  if(!decision)return
  decisions.delete(key)
  const {action,note}=decision
  const e=s.events,old=e.slice()
  // For a reviewed fringe, wait for contact, retaining its internal order
  // over up to 12 ms. Never move a return visit or exceed the stroke end.
  if(action==='接')for(const [contact,ps] of groupsForStroke){
    const pixels=new Set(ps),indices=[]
    for(let i=0;i<e.length;i+=3)if(pixels.has(e[i])&&old[i+1]<contact)indices.push(i+1)
    if(!indices.length)continue
    const start=Math.min(...indices.map(i=>old[i]))
    const room=Math.max(0,Math.round(s.end/g.duration*65535)-contact)
    const spread=Math.min(room,Math.round(.012*65535/g.duration),contact-start)
    for(const i of indices){
      const tick=contact+Math.round(spread*(old[i]-start)/(contact-start))
      e[i]=Math.max(e[i],tick)
    }
  }
  let count=0,delay=0
  for(let i=1;i<e.length;i+=3)if(e[i]!==old[i]){
    assert(e[i]>old[i])
    count++
    delay=Math.max(delay,(e[i]-old[i])*g.duration*1000/65535)
  }
  assert.equal(count>0,action==='接',key)
  report.push([id,char,s.number,s.name,action,count,delay.toFixed(3),note])
}
// Activate pixels by arrival. A newly connected branch may appear only once
// its earliest seed can reach it through the same stroke's original mask.
function scan(s,w,g,threshold){
  const e=s.events, times=new Map(),stride=w+2
  for(let i=0;i<e.length;i+=3){
    if(e[i+2]<threshold)continue
    const key=e[i]+2*Math.floor(e[i]/w)
    times.set(key,Math.min(times.get(key)??Infinity,e[i+1]))
  }
  const near=p=>(p%stride+.5+g.box[0]-s.from[0])**2+(Math.floor(p/stride)+.5+g.box[1]-s.from[1])**2
  const ordered=[...times.keys()].sort((a,b)=>times.get(a)-times.get(b)||near(a)-near(b))
  const active=new Set(),reached=new Map(),dirs=[1,-1,stride,-stride,stride-1,stride+1,1-stride,-1-stride]
  let islands=0
  for(const seed of ordered){
    if(reached.has(seed))continue
    islands++
    // Find the permanent component first. Never fill gaps or join separate marks.
    const group=new Set([seed])
    for(const p of group)for(const d of dirs)if(times.has(p+d))group.add(p+d)
    const sorted=[...group].sort((a,b)=>times.get(a)-times.get(b))
    for(const p of sorted){
      active.add(p)
      if(p!==seed&&!dirs.some(d=>reached.has(p+d)))continue
      const stack=[p],t=times.get(p)
      while(stack.length){
        const q=stack.pop()
        if(reached.has(q))continue
        reached.set(q,t)
        for(const d of dirs)if(active.has(q+d)&&!reached.has(q+d))stack.push(q+d)
      }
    }
  }
  assert.equal(reached.size,times.size)
  // Large branches and long gaps can be separate portions of a turn.
  // Only defer tiny detached clusters within the renderer's 18 ms fade.
  const groups=new Map()
  for(const [p,t] of reached)if(t>times.get(p)){
    if(!groups.has(t))groups.set(t,[])
    groups.get(t).push(p)
  }
  for(const [t,ps] of groups){
    if(ps.length>12||ps.some(p=>(t-times.get(p))*g.duration>65535*.018)){
      for(const p of ps)reached.delete(p)
      groupsForStroke.push([t,ps.map(p=>p-2*Math.floor(p/stride))])
      deferred.add(s.number)
    }
  }
  for(let i=0;i<e.length;i+=3){
    const k=e[i]+2*Math.floor(e[i]/w)
    if(reached.has(k))e[i+1]=Math.max(e[i+1],reached.get(k))
  }
  return islands
}
const deferred=new Set()
for(const {id,char,paths} of JSON.parse(read('index.json')).glyphs){
  deferred.clear()
  const g=glyphs[id],w=g.box[2],patch=[],split=[]
  let max=0,count=0
  assert.equal(paths.length,g.strokes.length)
  for(const [j,s] of g.strokes.entries()){
    groupsForStroke.length=0
    const before=s.events.slice()
    const parts=scan(s,w,g,128)
    if(parts>1)split.push((j+1)+'x'+parts)
    scan(s,w,g,1)
    const expected=before.slice()
    const previous=baseline[id]?.find(([n])=>n===j)?.[1]??[]
    for(let k=0;k<previous.length;k+=2)expected[previous[k]]=previous[k+1]
    assert.deepEqual(s.events,expected,id)
    review(id,char,s,g)
    const changes=[]
    for(let i=0;i<s.events.length;i+=3){
      const t=s.events[i+1]
      assert.equal(s.events[i],before[i])
      assert.equal(s.events[i+2],before[i+2])
      assert(t>=before[i+1]&&t<=Math.round(s.end/g.duration*65535)+1&&t>=Math.round(s.start/g.duration*65535)-1,id)
      if(t===before[i+1])continue
      changes.push(i+1,t)
      max=Math.max(max,(t-before[i+1])*g.duration*1000/65535)
      count++
    }
    if(changes.length)patch.push([j,changes])
  }
  if(count)updates[id]=patch
  rows.push([id,char,paths.length,patch.length,count,max.toFixed(2),split.join(',')||'-',[...deferred].join(',')||'-'])
}
assert.equal(decisions.size,0)
assert.equal(report.length,114)
assert.equal(new Set(report.map(r=>r[0])).size,87)
const write=(name,data)=>fs.writeFileSync(new URL(name,root),data+'\n')
const table=(name,cols,records)=>write(name,[cols,...records.map(r=>r.join('\t'))].join('\n'))
write('clean-timing.json',JSON.stringify(updates))
table('clean-timing.tsv','id\tchar\tstrokes\tchangedStrokes\tdelayedEvents\tmaxDelayMs\tseparateComponentsAt128\treviewedStrokes',rows)
table('timing-review/results.tsv','id\tchar\tstroke\tname\tdecision\tevents\tmaxDelayMs\tevidence',report)
const catalogURL=new URL('../../catalog.json',root)
const catalog=JSON.parse(fs.readFileSync(catalogURL))
const record=catalog.works.find(w=>w.directory==='luoshen/yuban/').files.find(f=>f.path==='clean-timing.json')
const bytes=read('../clean-timing.json')
record.bytes=bytes.length
record.sha256=createHash('sha256').update(bytes).digest('hex')
fs.writeFileSync(catalogURL,JSON.stringify(catalog,null,2)+'\n')
console.log({reviewed:report.length,adjusted:report.filter(r=>r[5]).length,events:report.reduce((n,r)=>n+r[5],0),max:Math.max(...report.map(r=>+r[6]))})
