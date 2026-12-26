export async function loadBlack(data,base){
  data.image='source/plate.jpg'
  const [res,timing]=await Promise.all([
    fetch(new URL('stroke-visits.json.gz',base)),
    fetch(new URL('../clean-timing.json',base)).then(r=>{
      if(!r.ok)throw Error('clean-timing '+r.status)
      return r.json()
    })
  ])
  if(!res.ok)throw Error('stroke-visits '+res.status)
  const bytes=new Uint8Array(await res.arrayBuffer())
  const stream=new Blob([bytes]).stream()
  const doc=await new Response(bytes[0]===31?stream.pipeThrough(new DecompressionStream('gzip')):stream).json()
  for(const g of data.glyphs){
    const v=doc.glyphs[g.id]
    if(String(v.box)!==String(g.box)||v.strokes.length!==g.paths.length)throw Error(g.id)
    // The verified source archive stays immutable. Only arrival ticks change.
    for(const [j,changes] of timing[g.id]??[]){
      const e=v.strokes[j].events
      for(let k=0;k<changes.length;k+=2){
        const i=changes[k],t=changes[k+1]
        if(i%3!==1||i>=e.length||t<e[i]||t>65535)throw Error(g.id+' timing')
        e[i]=t
      }
    }
    g.layers=v.strokes
    g.duration=v.duration??.7
  }
}

export function blackPlan(g){
  return {pixels:new ImageData(g.box[2],g.box[3])}
}

// Preserve completed neighbours under the active tile even when seeking backwards.
export function drawBlack(g,plan,seconds,focus=-1,under){
  const rgba=plan.pixels.data
  if(under)rgba.set(under.data)
  else rgba.fill(0)
  for(const [j,s] of g.layers.entries()){
    if(seconds<=s.start)break
    const e=s.events
    for(let i=0;i<e.length;i+=3){
      const p=e[i]*4,arrival=e[i+1]*g.duration/65535
      const level=seconds>=s.end?1:Math.min(1,(seconds-arrival)/.018)
      if(level<=0)continue
      const a=Math.round(e[i+2]*level)
      rgba[p+3]=Math.max(rgba[p+3],a)
      if(j===focus&&a){rgba[p]=165;rgba[p+1]=48;rgba[p+2]=24}
    }
  }
  return plan.pixels
}
