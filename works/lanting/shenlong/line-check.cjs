// Run from works/lanting/shenlong with Playwright and installed Chrome.
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const server=require('node:child_process').spawn(process.execPath,['../../../examples/lanting/serve.mjs','18247'],{windowsHide:true})
;(async()=>{
 let browser
 try {
  await Promise.race([require('node:events').once(server.stdout,'data'),require('node:events').once(server,'exit').then(()=>{throw Error('port unavailable')})])
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:18247/examples/lanting/')
  const result=await page.evaluate(async()=>{
   const p=document.querySelector('han-ductus')
   await p.ready
   const log=[]
   const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
   const sheet=document.createElement('canvas')
   sheet.width=1200;sheet.height=14*92
   const ctx=sheet.getContext('2d')
   ctx.fillStyle='#f7f6ef';ctx.fillRect(0,0,sheet.width,sheet.height)
   const revised={"1": "L01G07S09", "2": "L02G02S12", "3": "L03G03S13", "4": "L04G02S07", "5": "L05G01S08", "6": "L06G09S04", "7": "L07G10S07", "8": "L08G05S06", "9": "L09G07S09", "10": "L10G05S14", "11": "L11G02S07", "12": "L12G06S01", "13": "L13G01S03", "15": "L15G03S06", "16": "L16G08S05", "17": "L17G03S08", "18": "L18G08S06", "19": "L19G01S09", "20": "L20G02S07", "21": "L21G05S03", "22": "L22G10S10", "23": "L23G05S09", "24": "L24G04S06", "25": "L25G05S07", "26": "L26G01S07", "27": "L27G01S03", "28": "L28G01S06"}
   const choices=[4,7,4,3,12,9,3,11,9,11,9,6,3,6,4,6,9,4,6,3,9,10,6,3,9,1,10,8]
   for(const [i,n] of choices.entries()){
    const g=p.whole.shown.find(g=>g.line===i+1&&g.position===(Number(revised[i+1]?.slice(4,6))||n))
    const plan=p.select(g.id)
    const focus={L13G03:5,L26G01:9,L11G09:4,L14G06:16}
    const target=plan.steps.find(s=>s.segmentId===revised[i+1])??plan.steps.find(s=>s.owners.length>1)??plan.steps[focus[g.id]-1]??plan.steps[Math.floor(plan.steps.length/2)]
    const t=target.points[0][2]
    const x=i%2*600,y=Math.floor(i/2)*92
    const box=g.box.slice()
    if(target.owners.length>1){
     const [a,b]=target.points[0]
     box.splice(0,4,Math.round(a)-48,Math.round(b)-48,96,96)
    }
    const scale=79/Math.max(box[2],box[3])
    const tile=(src,j)=>ctx.drawImage(src,...box,x+j*85,y+12,box[2]*scale,box[3]*scale)
    ctx.fillStyle='#222';ctx.fillText(g.id+' '+g.text+'   '+target.segmentId+'   '+t,x,y+10)
    tile(p.image,0)
    let j=1
    for(const rate of [1,.25]){
     p.setRate(rate)
     await p.seek(Math.max(plan.steps[0].points[0][2],t-(rate===1?150:48)))
     const start=p.timeMs
     await p.play()
     await wait(115);tile(p.canvas,j++)
     const mid=p.timeMs
     await wait(210);p.pause();tile(p.canvas,j++)
     if(!(start<mid&&mid<p.timeMs))throw Error('clock '+g.id)
     log.push([g.id,g.text,target.segmentId,t,rate,start,Math.round(mid),Math.round(p.timeMs)].join('\t'))
    }
    await p.seek(plan.steps.at(-1).points.at(-1)[2]);tile(p.canvas,5)
    const row=p.line(i+1)
    await p.seek(row.steps.at(-1).points.at(-1)[2]);tile(p.canvas,6)
   }
   p.select()
   return {log,url:sheet.toDataURL()}
  })
  fs.writeFileSync('order/browser-lines.png',Buffer.from(result.url.split(',')[1],'base64'))
  fs.writeFileSync('order/browser-lines.tsv','字次\t字\t筆段\t段首\t倍率\t起點\t中間\t暫停\n'+result.log.join('\n')+'\n')
  const r=await page.locator('#seek').boundingBox()
  await page.mouse.move(r.x+8,r.y+r.height/2);await page.mouse.down()
  for(const [time,id] of [[24000,'02'],[15000,'01']]){
   await page.mouse.move(r.x+8+(r.width-16)*time/451338,r.y+r.height/2,{steps:6})
   await page.waitForTimeout(150)
   assert.equal(await page.locator('.active').innerText(),id)
  }
  await page.mouse.up()
  for(const [id,label] of [['L04G03','近似提取'],['L22G11','僅可連段展示'],['L01G13','可獨立提取']]){
   await page.locator('#first').selectOption(id)
   await page.locator('#note').filter({hasText:label}).waitFor()
  }
  await page.locator('#last').selectOption('L02G01')
  await page.locator('#end').click()
  await page.locator('#note').filter({hasText:'選段'}).waitFor()
  console.log(result.log.length,await page.locator('#note').innerText())
 }finally{if(browser)await browser.close();server.kill()}
})()
