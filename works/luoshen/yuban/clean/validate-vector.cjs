const fs=require('node:fs'),{chromium}=require('playwright')
const path=require('node:path')
const local=fs.existsSync(path.join(__dirname,'package/glyphs.json'))?path.join(__dirname,'package'):__dirname
const glyphs=JSON.parse(fs.readFileSync(path.join(local,'glyphs.json'))).glyphs
const rows=Object.entries(glyphs).filter(([k,g])=>g.d).map(([k,g])=>[k,g,fs.readFileSync(path.join(local,'glyphs',k+'.png')).toString('base64')])
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
 const page=await browser.newPage()
 const results=[]
 for(let i=0;i<rows.length;i+=10){
   const r=await page.evaluate(async(batch)=>{
      const out=[]
      for (const [k,g,b64] of batch){
       const [x,y,w,h]=g.box,c=document.createElement('canvas');c.width=w;c.height=h
       const z=c.getContext('2d',{willReadFrequently:true});z.translate(-x,-y);z.fillStyle='#000';z.fill(new Path2D(g.d),'evenodd')
       const actual=z.getImageData(0,0,w,h).data
       z.resetTransform();z.clearRect(0,0,w,h)
       const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();z.drawImage(img,0,0)
       const ref=z.getImageData(0,0,w,h).data
       let inter=0,union=0,diff=0
       for(let i=3;i<actual.length;i+=4){let a=actual[i]>=128,b=ref[i]>=128;inter+=a&&b;union+=a||b;diff+=Math.abs(actual[i]-ref[i])}
       out.push({id:k,iou:inter/union,meanAbsAlphaError:diff/(w*h)})
      }
      return out
   },rows.slice(i,i+10));results.push(...r)
 }
 await browser.close();results.sort((a,b)=>a.iou-b.iou)
 if(results.length!==243 || results.some(r=>r.iou<.95))throw Error(JSON.stringify(results.slice(0,6)))
 fs.writeFileSync(path.join(local,'vector-validation.json'),JSON.stringify({count:results.length,minIoU:results[0].iou,medianIoU:results[Math.floor(results.length/2)].iou,results},null,2))
 console.log('vector rendered',results.length,'worst',results.slice(0,3),'median',results[Math.floor(results.length/2)])
})().catch(e=>{console.error(e);process.exit(1)})
