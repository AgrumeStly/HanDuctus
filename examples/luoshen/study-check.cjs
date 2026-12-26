const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function run(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1360,height:1000}})
    await page.goto('http://127.0.0.1:8132/examples/luoshen/?mode=rubbing')
    await page.waitForSelector('luoshen-player:not([hidden])')
    await page.evaluate(async()=>{
      window.p=document.querySelector('luoshen-player')
      await p.ready
      p.select('L08G17')
      p.$('rate').value='0.25'
    })
    await page.locator('#strip button').nth(2).click()
    await page.waitForFunction(()=>!p.frame)
    const report=await page.evaluate(()=>{
      const s=p.selected[0].strokes
      const a=p.ctx.getImageData(0,0,p.ctx.canvas.width,p.ctx.canvas.height).data
      let red=0,black=0,early=0
      for(const e of p.plan.events){
        if(e.owners.every(i=>i>2)&&a[e.offset])early++
        if(!a[e.offset])continue
        if(a[e.offset-3]>100)red++
        else black++
      }
      return {red,black,early,stop:p.time>s[2].end&&p.time<s[3].start,count:s.length,name:s[2].name}
    })
    console.log(report)
    assert.ok(report.red>20&&report.black>20&&report.stop&&report.early===0)
    await page.screenshot({path:__dirname+'/stroke-study.png',fullPage:true})
    await page.click('#end')
    assert.equal(await page.evaluate(()=>p.time===p.duration&&p.focusStroke===-1),true)
    await page.setViewportSize({width:390,height:844})
    await page.evaluate(()=>{p.select('L07G10');p.$('rate').value='4';p.playStroke(p.selected[0].paths.length)})
    await page.waitForFunction(()=>!p.frame)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&p.$('strip').scrollLeft>0),true)
    await page.evaluate(()=>p.select('L05G09'))
    assert.equal(await page.locator('#strip button').count(),2)
    await page.evaluate(()=>p.select('L02G05'))
    assert.equal(await page.locator('#strip button').count(),0)
    await page.evaluate(()=>p.select())
    assert.equal(await page.locator('#study').isVisible(),false)
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
