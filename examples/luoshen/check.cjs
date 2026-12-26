const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fixture=process.argv.includes('--fixture')

async function test(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    if(fixture){
      const png=await page.evaluate(()=>{
        const c=document.createElement('canvas')
        c.width=90;c.height=40
        const ctx=c.getContext('2d')
        for(const x of [0,30,60]){
          ctx.fillRect(x+3,12,24,5)
          ctx.fillRect(x+13,4,5,30)
        }
        return c.toDataURL()
      })
      const glyphs=[60,30,0].map((x,i)=>({
        id:'L0'+(i+1)+'G01',char:'十',status:'可獨立提取',box:[x,0,30,40],
        paths:i===2?[]:[[[x+3,14,3],[x+27,14,3]],[[x+15,4,3],[x+15,34,3]]]
      }))
      await page.route('**/yuban/index.json',route=>route.fulfill({json:{glyphs,image:png,alpha:png}}))
    }
    await page.goto((process.env.DEMO_URL||'http://127.0.0.1:8132/examples/luoshen/')+'?mode=rubbing')
    await page.waitForSelector('luoshen-player:not([hidden])')
    const report=await page.evaluate(async()=>{
      window.p=document.querySelector('luoshen-player')
      await p.ready
      const {width,height}=p.alpha
      const ref=document.createElement('canvas')
      ref.width=width;ref.height=height
      const ctx=ref.getContext('2d')
      ctx.drawImage(p.alpha,0,0)
      const pixels=c=>c.getImageData(0,0,width,height).data
      const expected=pixels(ctx),actual=pixels(p.ctx)
      const repeat=p.glyphs.find(g=>g.occurrence===2)
      const boundary=p.glyphs.findIndex(g=>g.id.startsWith('L02'))
      const diff=expected.reduce((n,v,i)=>n+(i%4===3&&v!==actual[i]),0)
      p.select(p.glyphs[boundary-1].id,p.glyphs[boundary].id)
      return {diff,width,height,count:p.glyphs.length,range:p.selected.length,repeat:repeat.char,id:repeat.id}
    })
    console.log(browser.version(),report)
    assert.equal(report.range,2)
    if(!fixture){
      const gaps=await page.evaluate(()=>p.glyphs.filter(g=>g.char==='□').map(g=>{
        p.select(g.id)
        return p.selected.length>1&&p.$('save').disabled&&p.$('state').textContent.includes('缺位')
      }))
      assert.ok(gaps.length && gaps.every(Boolean))
      console.log('linked gaps',gaps.length)
      await page.click('#all')
    }
    await page.fill('#query',report.repeat)
    await page.locator('#text button').nth(1).click()
    assert.equal(await page.evaluate(()=>p.selected[0].id),report.id)
    if(fixture){
      assert.deepEqual(await page.evaluate(()=>{
        p.seek(.42*p.duration)
        return [6,14,29].map(y=>p.ctx.getImageData(15,y,1,1).data[3])
      }),[0,204,0])
    }
    await page.click('#end')
    for(const rate of ['1','0.25']){
      await page.selectOption('#rate',rate)
      await page.click('#toggle')
      await page.waitForTimeout(300)
      await page.click('#toggle')
      const t=await page.evaluate(()=>p.time)
      assert.ok(t>0)
      await page.locator('#seek').press('Home')
      assert.equal(await page.evaluate(()=>p.time),0)
    }
    await page.evaluate(()=>p.select(p.glyphs.find(g=>g.status==='可獨立提取'||g.status==='近似提取').id))
    const [file]=await Promise.all([page.waitForEvent('download'),page.click('#png')])
    assert.ok(file.suggestedFilename().endsWith('.png'))
    await page.setViewportSize({width:375,height:812})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    assert.equal(report.diff,0)
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
