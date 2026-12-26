// Reference renderer. Each event is a separate pass over source-constrained black
// ink. Max alpha blending avoids darkening subpixel boundaries at crossings.
export function renderClean(g,timeSeconds,focus=-1){
 const [x,y,w,h]=g.box
 const data=new Uint8ClampedArray(w*h*4),focusMask=new Uint8ClampedArray(w*h)
 if(!g.strokes.length)return {data,focusMask,width:w,height:h}
 const t=Math.max(0,Math.min(65535,timeSeconds/g.duration*65535))
 const scale=Math.max(1,65535*0.018/g.duration)
 for(let n=0;n<g.strokes.length;n++){
   const e=g.strokes[n].events
   for(let i=0;i<e.length;i+=3){
     const p=e[i],arrival=e[i+1],alpha=e[i+2]
     const level=timeSeconds>=g.duration?1:Math.max(0,Math.min(1,(t-arrival)/scale))
     const a=Math.round(alpha*level)
     data[4*p+3]=Math.max(data[4*p+3],a)
     if(n===focus)focusMask[p]=Math.max(focusMask[p],a)
   }
 }
 return {data,focusMask,width:w,height:h}
}
export function completedStroke(g,strokeIndex){
 const [x,y,w,h]=g.box,data=new Uint8ClampedArray(w*h*4)
 const e=g.strokes[strokeIndex].events
 for(let i=0;i<e.length;i+=3)data[4*e[i]+3]=Math.max(data[4*e[i]+3],e[i+2])
 return {data,width:w,height:h}
}
