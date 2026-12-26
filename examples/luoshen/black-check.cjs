const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=process.argv[2]||'http://127.0.0.1:8130/'
async function run(){
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1360,height:960}})
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>console.error(e.message))
    await page.goto(url)
    await page.locator('article a:has(h3)').filter({hasText:'洛神賦'}).click()
    await page.waitForSelector('luoshen-player:not([hidden])')
    await page.screenshot({path:process.env.TEMP+'/hd-roll.png'})
    const stats=await page.evaluate(async()=>{
      const p=window.p=document.querySelector('luoshen-player')
      if(!p.clean)throw Error('wrong edition')
      const ref=document.createElement('canvas')
      ref.width=p.alpha.width;ref.height=p.alpha.height
      const ctx=ref.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(p.alpha,0,0)
      const full=ctx.getImageData(0,0,ref.width,ref.height).data
      const read=()=>p.ctx.getImageData(0,0,p.ctx.canvas.width,p.ctx.canvas.height).data
      const same=(a,b,id)=>{if(a.length!==b.length||a.some((x,i)=>x!==b[i]))throw Error('mismatch '+id)}
      same(full,read(),'roll')
      p.seek(0)
      if(read().some(Boolean))throw Error('initial')
      p.seek(p.duration*.3)
      const before=read()
      p.seek(p.duration*.83);p.seek(p.duration*.3)
      same(before,read(),'rewind')
      p.seek(p.duration);same(full,read(),'end')
      let strokes=0,gaps=0,double=0,multi=0,marked=0
      for(const g of p.glyphs){
        const [x,y,w,h]=g.box
        p.select(g.id)
        if(g.char==='□'){
          if(g.layers.length||!p.gap||!p.$('save').disabled)throw Error(g.id)
          gaps++;continue
        }
        const img=new Image()
        img.src=new URL('glyphs/'+g.id+'.png',p.dataset.source).href
        await img.decode()
        ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0)
        const expected=ctx.getImageData(0,0,w,h).data
        same(expected,read(),g.id)
        const visits=new Uint8Array(w*h),a=new Uint8ClampedArray(expected.length)
        p.seek(0)
        for(const [j,l] of g.layers.entries()){
          const s=g.strokes[j]
          p.seek(s.start)
          same(a,read(),g.id+' before '+j)
          if(g.id==='L08G17'&&j===1){
            p.seek(g.duration/8)
            const frame=read()
            let added=0
            for(let i=3;i<frame.length;i+=4)if(frame[i]>a[i]){
              const pos=(i-3)/4
              assertStart(pos%w,Math.floor(pos/w))
              added++
            }
            function assertStart(x,y){if(x<29||x>34||y<68||y>72)throw Error('unexpected mark')}
            if(!added)throw Error('missing second stroke')
          }
          p.seek((s.start+s.end)/2)
          const mid=read(),seen=new Set()
          for(let k=0;k<l.events.length;k+=3){
            const word=l.events[k]*256+l.events[k+2]
            const i=word>>>8,b=word&255
            if(!seen.has(i))visits[i]++
            seen.add(i)
            a[4*i+3]=Math.max(b,a[4*i+3])
          }
          p.seek(s.end)
          same(a,read(),g.id+' #'+j)
          if(mid.some((v,i)=>v>a[i]))throw Error('early '+g.id)
          // Every opaque intersection must be repaintable in isolated mode.
          p.focusStroke=j;p.seek(s.end,true)
          const red=read()
          for(let k=0;k<l.events.length;k+=3){
            const word=l.events[k]*256+l.events[k+2]
            const i=word>>>8
            if((word&255)>=128&&visits[i]>1){
              if(red[4*i]<100)throw Error('missing visit '+g.id)
              marked++
            }
          }
          strokes++
        }
        for(const n of visits){if(n>=2)double++;if(n>=3)multi++}
        same(expected,a,g.id+' composition')
      }
      return {strokes,gaps,double,multi,marked}
    })
    console.log(stats)
    assert.deepEqual(stats,{strokes:2286,gaps:7,double:54405,multi:5706,marked:60409})
    await page.setViewportSize({width:390,height:844})
    await page.locator('.samples button').nth(1).click()
    await page.waitForFunction(()=>!p.frame)
    assert.ok(await page.evaluate(()=>p.focusStroke===2&&p.selected[0].id==='L08G17'&&document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:process.env.TEMP+'/hd-phone.png',fullPage:true})
    await page.locator('#strip button').last().click()
    await page.waitForFunction(()=>!p.frame)
    assert.ok(await page.evaluate(()=>p.focusStroke===4))
    for(const rate of ['1','0.25']){
      await page.locator('#rate').selectOption(rate)
      await page.evaluate(()=>{p.seek(0);p.play()})
      const frames=await page.evaluate(async()=>{
        const sheet=document.createElement('canvas')
        sheet.width=960;sheet.height=120
        const [a,b,c,d,e]=p.selected[0].strokes
        const times=[a.end,b.end,(c.start+c.end)/2,c.end,(d.start+d.end)/2,d.end,(e.start+e.end)/2,p.duration]
        let n=0
        while(n<8){
          await new Promise(requestAnimationFrame)
          if(p.time>=times[n]-1e-6)sheet.getContext('2d').drawImage(p.ctx.canvas,120*n++,0,120,120)
        }
        return sheet.toDataURL().split(',')[1]
      })
      require('fs').writeFileSync(process.env.TEMP+'/hd-'+rate+'.png',Buffer.from(frames,'base64'))
    }
    await page.locator('#ink').click()
    await page.waitForFunction(()=>!p.clean)
    await page.waitForSelector('luoshen-player:not([hidden])')
    assert.equal(await page.evaluate(()=>document.querySelector('luoshen-player').clean),false)
    await page.goto(url+'?work=lanting')
    await page.waitForSelector('han-ductus:not([hidden])')
    console.log('mobile, replay, original and Lanting OK')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
