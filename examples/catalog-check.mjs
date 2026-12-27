import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const root=new URL('../works/',import.meta.url)
const json=async url=>JSON.parse(await readFile(url,'utf8'))
const catalog=await json(new URL('catalog.json',root))
if(process.argv.includes('--local25')){
  const local=await json(new URL('local25/catalog.json',root))
  assert.equal(local.works.length,25)
  assert.equal(local.works.reduce((n,w)=>n+w.occurrences,0),20846)
  for(const w of local.works){
            const i=catalog.works.findIndex(x=>x.workId===w.workId&&x.versionId===w.versionId)
            if(i<0)catalog.works.push(w)
            else catalog.works[i]=w
          }
}
const versions=new Set()
for(const w of catalog.works){
  const key=w.workId+'/'+w.versionId
  assert(!versions.has(key),key)
  versions.add(key)
  const dir=new URL(w.directory,root)
  const source=await json(new URL('source.json',dir))
  assert.equal(source.workId+'/'+source.versionId,key)
  assert.equal(w.author,source.author)
  assert(w.files.some(f=>f.path===w.cover))
  for(const file of w.files){
    const bytes=await readFile(new URL(file.path,dir))
    assert.equal(bytes.length,file.bytes,file.path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path)
  }
  const index=await json(new URL('index.json',dir))
  if(w.format==='album'){
    const rows=new Map(index.glyphs.map(g=>[g.id,g]))
    const pages=new Set(index.pages.map(p=>p.id))
    assert.equal(rows.size,index.glyphs.length)
    assert.equal(index.glyphs.filter(g=>g.gap).length,w.gaps)
    assert.equal(rows.size,w.gaps+w.occurrences)
    const order=new Set(index.readingOrder)
    assert.equal(order.size,index.readingOrder.length)
    for(const id of order)assert(rows.has(id),key+' '+id)
    for(const g of rows.values()){
      assert(pages.has(g.page),key+' '+g.id)
      if(!g.gap)assert(g.strokes>0 && g.duration>0,key+' '+g.id)
    }
    for(const [id,label] of w.samples)assert.equal(rows.get(id)?.char,label)
    assert(index.revision.sourceEvidencePreserved)
    console.log(key,w.occurrences,'visible,',w.gaps,'gaps,',w.files.length,'files OK')
    continue
  }
  assert(['scroll','rubbing'].includes(w.format))
  if(w.clean){
    const {directory,segments}=w.clean
    const sim=await json(new URL(directory+'index.json',dir))
    assert.deepEqual(sim.glyphs.map(g=>[g.id,g.char]),index.glyphs.map(g=>[g.id,g.char]))
    assert.equal(sim.glyphs.reduce((n,g)=>n+g.paths.length,0),segments)
  }
  const rows=w.format==='scroll'?index.lines.flatMap(l=>l.occurrences):index.glyphs
  const ids=new Map(rows.map(g=>[g.id,g]))
  assert.equal(ids.size,rows.length)
  assert.equal(new Set(rows.map(g=>g.id.split('G')[0])).size,w.lines)
  assert.equal(rows.filter(g=>g.char==='□').length,w.gaps??0)
  assert.equal(rows.filter(g=>g.role==='cancellation').length,w.cancellations??0)
  assert.equal(rows.length,w.occurrences+(w.gaps??0)+(w.cancellations??0))
  assert(w.samples.length)
  for(const [id,label] of w.samples){
    const g=ids.get(id)
    assert(g && label.startsWith(g.text??g.char),key+' '+id)
  }
  console.log(key,w.occurrences,'occurrences,',w.files.length,'files OK')
}
