// Probe the actual canvas before/after each directed pass. No wall-clock claims.
const {chromium} = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
async function run(){
  const browser=await chromium.launch({channel:'chrome'})
  try {
    const page=await browser.newPage()
    await page.goto('http://127.0.0.1:8132/examples/luoshen/?mode=rubbing')
    await page.waitForSelector('luoshen-player:not([hidden])')
    const result=await page.evaluate(async()=>{
      const p=document.querySelector('luoshen-player')
      await p.ready
      const rows=[], errors=[]
      let count=0,crossings=0,steps=0
      for(const g of p.glyphs){
        if(!g.paths.length)continue
        p.select(g.id)
        const [, , w,h]=g.box
        const sample=()=>p.ctx.getImageData(0,0,w,h).data
        const final=sample()
        if(!g.names || g.names.length!==g.paths.length || p.$('strip').children.length!==g.paths.length)throw Error('missing stroke '+g.id)
        if(!p.studyPlan.events.every(e=>e.owners.length===e.visits.length&&e.owners.every(i=>g.names[i])))throw Error('event owner '+g.id)
        p.seek(0)
        let prev=sample()
        const ends=[]
        for(const e of g.edges)ends[e.stroke]=(e.t+e.dt)/g.total
        for(const [j,end] of ends.entries()){
          const start=g.edges.find(e=>e.stroke===j).t/g.total
          let gain=0
          for(const time of [(start+end)/2,(end+(ends[j+1] ? g.strokes[j+1].start/g.duration : 1))/2]){
            p.seek(time*g.duration)
            const image=sample()
            for(let i=3;i<image.length;i+=4){
              const delta=image[i]-prev[i]
              if(delta<0 || image[i]>final[i])throw Error(g.id+' non-monotone pixel')
              gain+=delta
            }
            prev=image
            steps++
          }
          const stroke=p.$('strip').children[j]
          if(stroke.getAttribute('aria-pressed')!=='true')throw Error('active stroke '+g.id+'/'+j)
          const owned=p.plan.events.filter(e=>e.owners.includes(j))
          if(!owned.length)throw Error('empty stroke '+g.id+'/'+(j+1))
          rows.push([g.id,g.char,j+1,Math.round(gain/255*10)/10,g.names[j],owned.length])
        }
        for(const {visits} of p.plan.events){
          if(visits.some((t,k)=>k&&t<visits[k-1]))throw Error('event order '+g.id)
          if(visits.length>1)crossings++
        }
        p.seek(g.duration)
        const done=sample()
        if(!done.every((v,i)=>v===final[i]))errors.push(g.id)
        count++
      }
      return {rows,errors,count,crossings,steps}
    })
    const {rows,...report}=result
    console.log(browser.version(), report, 'strokes',rows.length,'weak',rows.filter(r=>r[3]<2).length)
    assert.deepEqual(result.errors,[])
    assert.equal(result.count,243)
    fs.writeFileSync(__dirname+'/audit.tsv',['字位\t字\t筆序\t本筆新增等效像素\t筆名\t含交點像素',...rows.map(r=>r.join('\t'))].join('\n')+'\n')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})


