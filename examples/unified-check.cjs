const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const base=process.argv[2]||'http://127.0.0.1:8130/'
const output=path.resolve(__dirname,'../.roll-check/unified')
fs.mkdirSync(output,{recursive:true})
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const works=(await (await fetch(base+'works/catalog.json')).json()).works
    const page=await browser.newPage({viewport:{width:1360,height:960}})
    page.setDefaultTimeout(16000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const el=id=>page.locator('#mount >> #'+id)
    await page.goto(base+'?work=lanting')
    await el('toggle').waitFor()
    await page.evaluate(()=>{
      const mount=document.querySelector('#mount')
      window.initial=[mount.playback,mount.panel,mount.playback.controls.transport]
    })
    const select=page.locator('.intro select')
    const wait=work=>page.waitForFunction(id=>{
      const m=document.querySelector('#mount')
      return m.playback.player.edition.workId===id&&!document.querySelector('.intro select').disabled
    },work.workId)
    await el('rate').selectOption('2')
    await el('compare').click()
    for(const [index,work] of [...works,works[0]].entries()){
      if(index){
        await select.selectOption({index:index%works.length})
        await wait(work)
      }
      assert(await page.evaluate(()=>{
        const m=document.querySelector('#mount')
        const [clock,panel,transport]=window.initial
        return m.playback===clock&&m.panel===panel&&m.children.length===1&&
          m.firstElementChild.shadowRoot.querySelector('#transport')===transport&&
          m.firstElementChild.playback===clock
      }))
      assert.equal(await el('rate').inputValue(),'2')
      assert.equal(await el('compare').getAttribute('aria-pressed'),'false')
      assert.equal(await el('error').innerText(),'')
      assert.equal(new URL(page.url()).searchParams.get('work'),work.workId)
      await el('replay').click()
      await page.waitForFunction(()=>{
        const {seek}=document.querySelector('#mount').playback.controls
        return +seek.value>+seek.min
      })
      await el('toggle').click()
      const paused=await el('seek').inputValue()
      await page.waitForTimeout(60)
      assert.equal(await el('seek').inputValue(),paused)
      await el('end').click()
      await page.waitForFunction(()=>{
        const {seek}=document.querySelector('#mount').playback.controls
        return Math.abs(+seek.value-Number(seek.max))<1e-8
      })
      if(index<3){
        await el('compare').click()
        const id=work.samples[0][0]
        await el('first').selectOption(id)
        await page.waitForFunction(()=>!document.querySelector('#mount').playback.controls.transport.disabled)
        await el('zoom').selectOption('2')
        if(work.format!=='scroll')await el('zoom').selectOption('1')
        else await el('zoom').selectOption('8')
        if(work.format==='album'){
          assert(await el('ink').isDisabled())
          for(const type of ['svg','png']){
            const [file]=await Promise.all([page.waitForEvent('download'),el(type).click()])
            const data=fs.readFileSync(await file.path())
            if(type==='svg')assert(data.toString().includes('<path'))
            else assert.equal(data.readUInt32BE(),0x89504e47)
          }
          await page.locator('#strip button:enabled').first().click()
          await page.waitForFunction(()=>!document.querySelector('#mount').playback.playing)
          assert(+await el('seek').inputValue()>0)
        }
        await el('end').click()
        for(const width of [1360,390]){
          await page.setViewportSize({width,height:width===390?844:960})
          await page.waitForTimeout(100)
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
          assert(await el('stage').evaluate(stage=>{
            const tops=[...stage.querySelectorAll('.pane')].map(el=>el.getBoundingClientRect().top)
            return tops.length===2&&Math.abs(tops[0]-tops[1])<1
          }))
          await el('stage').scrollIntoViewIfNeeded()
          await page.screenshot({path:path.join(output,work.workId+'-'+width+'.png')})
        }
        await page.setViewportSize({width:1360,height:960})
        await el('compare').click()
      }
      console.log(work.workId,'OK')
    }
    await page.goBack()
    await wait(works.at(-1))
    await page.goForward()
    await wait(works[0])
    assert.deepEqual(errors,[])
    console.log('history OK, no page errors')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
