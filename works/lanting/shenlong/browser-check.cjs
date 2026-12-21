const {chromium}=require('playwright')
const server=require('node:child_process').spawn(process.execPath,['../../../examples/lanting/serve.mjs','18246'],{windowsHide:true})
;(async()=>{
 let browser
 try{
  await Promise.race([
    require('node:events').once(server.stdout,'data'),
    require('node:events').once(server,'exit').then(()=>{throw Error('test server stopped')})
  ])
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:18246/examples/lanting/check.html')
  await page.waitForFunction(()=>/抽查結束|失敗/.test(document.querySelector('#log').textContent),null,{timeout:60000})
  const log=await page.locator('#log').innerText()
  console.log(log)
  if(!log.includes('抽查結束'))throw Error(log)
  await page.evaluate(async()=>{
    const p=document.querySelector('han-ductus')
    for(const id of ['L01G03','L01G04'])for(const rate of [1,.25]){
      const plan=p.select(id), box=plan.shown[0].box
      p.setRate(rate)
      const start=p.timeMs, duration=plan.steps.at(-1).points.at(-1)[2]-start
      const group=document.createElement('section')
      group.append(id+' '+rate+'x ',document.createElement('br'))
      document.querySelector('#samples').append(group)
      await p.play()
      let prev=start
      for(let i=0;i<8;i++){
        await new Promise(r=>setTimeout(r,Math.ceil(duration/8/rate)))
        const c=document.createElement('canvas')
        c.width=box[2];c.height=box[3];c.getContext('2d').drawImage(p.canvas,...box,0,0,c.width,c.height)
        group.append(c)
        if(p.timeMs<prev)throw Error('time reversal')
        prev=p.timeMs
      }
      p.pause()
      if(prev<=start)throw Error('no playback')
    }
  })
  await page.locator('#samples').screenshot({path:'browser-check.png'})
 } finally {if(browser)await browser.close();server.kill()}
})()
