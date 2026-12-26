import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const root=new URL('../works/',import.meta.url)
const json=async url=>JSON.parse(await readFile(url,'utf8'))
const catalog=await json(new URL('catalog.json',root))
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
