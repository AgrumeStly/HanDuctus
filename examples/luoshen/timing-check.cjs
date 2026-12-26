const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../../works/luoshen/yuban')
const review=path.join(dir,'timing-review')
const rows=fs.readFileSync(path.join(review,'results.tsv'),'utf8').trim().split(/\r?\n/).slice(1).map(r=>r.split('\t'))
const source=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(dir,'clean/stroke-visits.json.gz')))).glyphs
const previous=require(path.join(review,'before.json'))
const patch=require(path.join(dir,'clean-timing.json'))
const targets=new Map(rows.map(r=>[r[0]+'-'+r[2],r]))
let changed=0
function apply(events,edits){
  const e=events.slice()
  for(let i=0;i<edits.length;i+=2){
    assert.equal(edits[i]%3,1)
    assert(edits[i]<e.length)
    e[edits[i]]=edits[i+1]
  }
  return e
}
const cases=[]
for(const [id,g] of Object.entries(source)){
  for(const [j,s] of g.strokes.entries()){
    const from=apply(s.events,new Map(previous[id]).get(j)??[])
    const to=apply(s.events,new Map(patch[id]).get(j)??[])
    const row=targets.get(id+'-'+(j+1))
    if(!row){assert.deepEqual(to,from);continue}
    const under=new Uint8Array(g.box[2]*g.box[3])
    for(const {events:e} of g.strokes.slice(0,j)){
      for(let i=0;i<e.length;i+=3)under[e[i]]=Math.max(under[e[i]],e[i+2])
    }
    let n=0,max=0,time=(s.start+s.end)/2
    for(let i=1;i<to.length;i+=3){
      if(to[i]===from[i])continue
      assert(to[i]>from[i]&&to[i]<=Math.round(s.end/g.duration*65535)+1)
      n++
      if(to[i]-from[i]>max&&under[to[i-1]]<to[i+1]){
        max=to[i]-from[i]
        time=Math.min(s.end-.000001,to[i]*g.duration/65535+.0179-max*g.duration/65535/2)
      }
    }
    assert.equal(n,+row[5])
    if(n&&!max)console.log(label,'overwritten',n)
    changed+=n
    cases.push({id,j,time,to,from,label:id+' #'+(j+1)})
  }
}
assert.equal(cases.length,114)
assert.equal(changed,1887)
async function test(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage()
    await page.goto((process.argv[2]||'http://127.0.0.1:8147/')+'?work=luoshen')
    await page.waitForSelector('luoshen-player:not([hidden])')
    const stats=await page.evaluate(async cases=>{
      const p=document.querySelector('luoshen-player')
      let checks=0,visible=0
      const sheets=[]
      for(const [n,{id,j,time,to,from,label}] of cases.entries()){
        p.select(id)
        const g=p.selected[0],s=g.strokes[j],[x,y,w,h]=g.box
        if(JSON.stringify(s.events)!==JSON.stringify(to))throw Error(label+' not deployed')
        const read=()=>p.ctx.getImageData(0,0,w,h)
        p.seek(s.start)
        const prior=read()
        function expected(events,t){
          const out=new ImageData(prior.data.slice(),w,h)
          for(let k=0;k<events.length;k+=3){
            const i=events[k]*4+3
            const frac=t>=s.end?1:Math.max(0,Math.min(1,(t-events[k+1]*g.duration/65535)/.018))
            out.data[i]=Math.max(out.data[i],Math.round(events[k+2]*frac))
          }
          return out
        }
        const times=Array.from({length:17},(_,i)=>i===16?s.end:s.start+(s.end-s.start)*i/16)
        times.push(time,s.end,time)
        for(const t of times){
          p.seek(t)
          const e=expected(to,t)
          if(read().data.some((v,i)=>v!==e.data[i]))throw Error(label+' '+t)
          checks++
        }
        const old=expected(from,time)
        if(read().data.some((v,i)=>v!==old.data[i]))visible++
        if(n%19===0){
          const sheet=document.createElement('canvas')
          sheet.width=890;sheet.height=19*106
          sheets.push(sheet)
        }
        const ctx=sheets.at(-1).getContext('2d'),top=n%19*106
        ctx.fillStyle=n%2?'#f5f2eb':'#fff'
        ctx.fillRect(0,top,890,106)
        ctx.fillStyle='#432f24';ctx.font='13px sans-serif'
        ctx.fillText(label,5,top+30);ctx.fillText(g.char+' '+s.name,5,top+54)
        ctx.fillText((time*1000).toFixed(0)+' ms',5,top+78)
        const scale=96/Math.max(w,h)
        function put(canvas,i){ctx.drawImage(canvas,102+i*112+(96-w*scale)/2,top+5+(96-h*scale)/2,w*scale,h*scale)}
        put(p.$('source'),0)
        const tile=document.createElement('canvas')
        tile.width=w;tile.height=h
        tile.getContext('2d').putImageData(old,0,0)
        put(tile,1);put(p.ctx.canvas,2)
        for(let i=1;i<=4;i++){
          p.focusStroke=j;p.seek(times[i*4-1],true)
          put(p.ctx.canvas,2+i)
        }
      }
      return {checks,visible,sheets:sheets.map(c=>c.toDataURL().split(',')[1])}
    },cases)
    stats.sheets.forEach((b,i)=>fs.writeFileSync(path.join(review,'proof-'+(i+1)+'.png'),Buffer.from(b,'base64')))
    assert.equal(stats.checks,2280)
    assert.equal(stats.visible,90)
    console.log({changed,checks:stats.checks,visibleAtSample:stats.visible})
    for(const rate of ['1','0.25']){
      await page.locator('#rate').selectOption(rate)
      for(const key of ['L05G05-2','L03G21-2','L07G17-2','L08G18-10']){
        await page.evaluate(key=>{
          const p=document.querySelector('luoshen-player'),[id,n]=key.split('-')
          p.select(id);p.playStroke(+n)
        },key)
        await page.waitForFunction(()=>!document.querySelector('luoshen-player').frame)
        assert(await page.evaluate(()=>{
          const p=document.querySelector('luoshen-player')
          return p.time>=p.selected[0].strokes[p.focusStroke].end
        }))
      }
      console.log(rate+'x replay OK')
    }
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
