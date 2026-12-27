// This renderer does NOT generate a font-shaped or synthetic brush ribbon.
// Every event is a source-mask pixel and an independent ordered visit.
// Source-over would darken repeated subpixel edges; max alpha preserves final silhouette.
export function renderGlyph(g, seconds, focusedStroke = -1) {
  const [x,y,w,h] = g.cropBox, data = new Uint8ClampedArray(4*w*h),
    focus = new Uint8ClampedArray(w*h)
  if (!g.strokes?.length) return {data,focus,width:w,height:h}
  const duration=g.duration||1
  let fraction=Math.max(0,Math.min(1,seconds/duration))
  let t=fraction*65535, span=Math.max(1,65535*.020/duration)
  for(let j=0;j<g.strokes.length;j++){
    let vals=g.strokes[j].events
    for(let i=0;i<vals.length;i+=3){
      const p=vals[i],arrival=vals[i+1],alpha=vals[i+2]
      const opacity=fraction>=1?alpha:Math.round(alpha*Math.max(0,Math.min(1,(t-arrival)/span)))
      data[p*4+3]=Math.max(data[p*4+3],opacity)
      if(j===focusedStroke)focus[p]=Math.max(focus[p],opacity)
    }
  }
  return {data,focus,width:w,height:h}
}
export function independentStroke(g, n) {
  const [, , w,h]=g.cropBox,data=new Uint8ClampedArray(w*h*4)
  for(let i=0,e=g.strokes[n].events;i<e.length;i+=3)
    data[e[i]*4+3]=Math.max(data[e[i]*4+3],e[i+2])
  return {data,width:w,height:h}
}
export async function loadPage(dir,page) {
  const r=await fetch(dir+'/pages/'+page+'/stroke-visits.json.gz')
  if(!r.ok)throw new Error('Cannot open page visit data: '+page)
  return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
}
