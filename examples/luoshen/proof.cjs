const {chromium}=require('playwright')
const fs=require('node:fs')
const prefix=process.argv.includes('--black')?'black-':''
const url=process.env.DEMO_URL||'http://127.0.0.1:8132/examples/luoshen/'
async function run(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1300,height:960}})
    await page.goto(url+(prefix?'':'?mode=rubbing'))
    await page.waitForSelector('luoshen-player:not([hidden])')
    await page.evaluate(async()=>{window.p=document.querySelector('luoshen-player');await p.ready})
    await page.screenshot({path:__dirname+'/'+prefix+'comparison.png',fullPage:true})
    for(const [id,rate] of [['L02G01',1],['L08G17',.25]]){
      const report=await page.evaluate(async({id,rate})=>{
        p.select(id)
        p.$('rate').value=rate
        const sheet=document.createElement('canvas')
        sheet.width=1080;sheet.height=810
        const ctx=sheet.getContext('2d')
        ctx.fillStyle='#faf9f3';ctx.fillRect(0,0,1080,810)
        ctx.fillStyle='#292824';ctx.font='17px sans-serif'
        let n=0
        function snapshot(c,label){
          const x=n%6*180,y=Math.floor(n/6)*202
          const ratio=Math.min(170/c.width,170/c.height)
          ctx.fillText(label,x+8,y+20)
          ctx.drawImage(c,x+90-c.width*ratio/2,y+110-c.height*ratio/2,c.width*ratio,c.height*ratio)
          n++
        }
        snapshot(p.$('source'),id+' · '+rate+'×')
        const times=[]
        p.play()
        while(p.frame){
          await new Promise(requestAnimationFrame)
          times.push(performance.now())
          if(n<23&&p.time/p.duration>=(n-1)/22)snapshot(p.$('ink'),p.time.toFixed(3)+' s')
        }
        snapshot(p.$('ink'),'Final')
        return {image:sheet.toDataURL(),frames:times.length,ms:times.at(-1)-times[0],duration:p.duration}
      },{id,rate})
      const {image,...metrics}=report
      console.log(id,rate,metrics)
      fs.writeFileSync(__dirname+'/'+prefix+id+'.png',Buffer.from(image.split(',')[1],'base64'))
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
