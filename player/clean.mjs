// Keep paths in plate coordinates. Only alpha changes, never the original masks.
import {adjustCleanSamples} from './order.mjs'
const start = s => s.range?.[0] ?? s.points[0][2]
const end = s => s.range?.[1] ?? s.points.at(-1)[2]

function raster(d, [x,y,w,h]) {
  const canvas = typeof document === 'undefined'
    ? new OffscreenCanvas(w,h) : document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d')
  ctx.translate(-x,-y)
  ctx.fill(new Path2D(d),'evenodd')
  const rgba=ctx.getImageData(0,0,w,h).data
  canvas.width=canvas.height=1
  return rgba
}

// Multi-source flood inside the silhouette. A new pixel inherits all visits
// from one nearby pixel, never the earliest time from several crossing arms.
function donors(rgba,w,total,excluded,arrival) {
  const n=total.length, src=new Int32Array(n).fill(-1), queue=new Int32Array(n)
  let tail=0
  function push(p,from) {
    if(src[p]!==-1 || !rgba[4*p+3]) return
    src[p]=from
    queue[tail++]=p
  }
  for(let p=0;p<n;p++) if(total[p] || excluded[p]) push(p,p)
  for(let i=0;i<tail;i++) {
    const p=queue[i], x=p%w
    if(x) push(p-1,src[p])
    if(x<w-1) push(p+1,src[p])
    if(p>=w) push(p-w,src[p])
    if(p<n-w) push(p+w,src[p])
  }
  // In a one-pixel gap between visits, favour the locally continuous
  // front. On a tie avoid extending an earlier stroke into a later one.
  for(let p=0;p<n;p++) {
    if(src[p]<0 || total[p] || excluded[p]) continue
    const x=p%w,y=Math.floor(p/w)
    let best=0, winner=src[p]
    for(let j=Math.max(0,y-1);j<=Math.min(n/w-1,y+1);j++)
      for(let i=Math.max(0,x-1);i<=Math.min(w-1,x+1);i++) {
        const q=j*w+i
        if(!total[q] && !excluded[q] || !rgba[q*4+3]) continue
        let support=0
        for(let v=Math.max(0,y-1);v<=Math.min(n/w-1,y+1);v++)
          for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++) {
            const r=v*w+u
            if(rgba[4*r+3] && (total[r] || excluded[r]) &&
               Math.abs(arrival[q]-arrival[r])<=16) support+=u===x||v===y?2:1
          }
        if(support>best || (support===best && arrival[q]>arrival[winner])) {
          best=support
          winner=q
        }
      }
    src[p]=winner
  }
  // Isolated antialias fragments and detached tips may have no seed.
  for(let p=0;p<n;p++) if(rgba[p*4+3] && src[p]<0) {
    const x=p%w,y=Math.floor(p/w)
    for(let r=1;r<=Math.max(w,n/w) && src[p]<0;r++) {
      let best=Infinity
      for(let j=Math.max(0,y-r);j<=Math.min(n/w-1,y+r);j++) {
        for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++) {
          const q=j*w+i,dist=(i-x)**2+(j-y)**2
          if((total[q] || excluded[q]) && dist<best) {
            src[p]=q
            best=dist
          }
        }
      }
    }
    if(src[p]<0) throw Error('No segment matches the outline')
  }
  return src
}

// Estimate average half-width from covered area and trace length.
// Direction and time come from the ordered samples (including reversals).
function corridor(points,samples) {
  let length=0
  const edges=[]
  for(let i=1;i<points.length;i++) {
    const [x,y]=points[i-1], dx=points[i][0]-x, dy=points[i][1]-y
    const sq=dx*dx+dy*dy
    if(sq) edges.push({x,y,dx,dy,sq})
    length+=Math.sqrt(sq)
  }
  const radius=Math.min(12,Math.max(1.5,samples.length/8/(length+2)))
  return (x,y)=>{
    if(!length) return true
    for(const e of edges) {
      const u=x-e.x,v=y-e.y
      const t=Math.max(0,Math.min(1,(u*e.dx+v*e.dy)/e.sq))
      if((u-t*e.dx)**2+(v-t*e.dy)**2<=radius**2) return true
    }
    return false
  }
}

// A reordered fold may brush past its returning arm across a white gap.
// Only defer tiny, temporally isolated islands touching the later arm of
// this very pass. Keep entry marks, detached dots and repeated visits.
function joinFront(values,w,entry,prior) {
  const at=new Map(), seen=new Set()
  for(let i=0;i<values.length;i+=4) {
    const p=values[i]
    if(values[i+3]) at.set(p,i)
  }
  const time=i=>(values[i+1]+values[i+2])/2
  for(const [seed,first] of at) {
    if(seen.has(seed)) continue
    const group=[seed], later=new Set()
    seen.add(seed)
    let protect=false
    for(const p of group) {
      const i=at.get(p), t=time(i)
      if(t<=entry+8) protect=true
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
        if(p%w+dx<0 || p%w+dx>=w) continue
        const q=p+dy*w+dx, j=at.get(q)
        if(prior.has(q)) protect=true
        if(j===undefined) continue
        const dt=time(j)-t
        if(dt>16) later.add(j)
        else if(dt < -16) protect=true
        else if(!seen.has(q)) {seen.add(q);group.push(q)}
      }
    }
    if(protect || group.length>8 || later.size<group.length) continue
    // Inherit the nearest adjacent contact on the continuous return.
    for(const p of group) {
      const i=at.get(p)
      let best=Infinity, anchor=first
      for(const j of later) {
        const q=values[j], d=(p%w-q%w)**2+(Math.floor(p/w)-Math.floor(q/w))**2
        if(d<best || (d===best && time(j)<time(anchor))) {best=d;anchor=j}
      }
      values.push(p,values[anchor+1],values[anchor+2],values[i+3])
      values[i+3]=0
    }
  }
}

function tile(row, input, selected, d, single, offset, occupied, stride) {
  const [x,y,w,h]=row.box, n=w*h
  const [ox,oy,ow]=input.box
  const rgba=raster(d,row.box)
  const total=new Uint16Array(n), peak=new Uint8Array(n), excluded=new Uint8Array(n)
  const local = id => {
    const u=id%ow+ox-x, v=Math.floor(id/ow)+oy-y
    return u<0 || v<0 || u>=w || v>=h ? -1 : v*w+u
  }
  for(const {id,samples:s} of input.segments) {
    const step=selected.get(id)
    if(single && !step) continue
    for(let i=0;i<s.length;i+=4) {
      const p=local(s[i])
      if(p<0) continue
      if(!step) {
        if(!single) excluded[p]=1
      } else if(s[i+1]<end(step) && s[i+2]>start(step)) {
        total[p]+=s[i+3]
        peak[p]=Math.max(peak[p],s[i+3])
      }
    }
  }
  // Pick the first supported visit. A weak graze on a later branch keeps
  // its timing record, but cannot turn that branch black.
  const arrival=new Uint32Array(n).fill(0xffffffff)
  for(const {id,samples:s} of input.segments) {
    const step=selected.get(id)
    if(!step) continue
    const inside=corridor(step.points,s)
    for(let i=0;i<s.length;i+=4) {
      const q=local(s[i]),a=Math.max(start(step),s[i+1]),b=Math.min(end(step),s[i+2])
      if(q<0 || a>=b || a+b>=arrival[q]) continue
      const amount=s[i+3]
      if(amount<peak[q] && (amount*4<total[q] ||
          !inside(x+q%w,y+Math.floor(q/w)))) continue
      arrival[q]=a+b
    }
  }
  const src=donors(rgba,w,total,excluded,arrival)
  const head=new Int32Array(n).fill(-1), next=new Int32Array(n)
  for(let p=0;p<n;p++) {
    if(!rgba[p*4+3]) continue
    const q=src[p], pos=(y+Math.floor(p/w))*stride+x+p%w
    if(!total[q] || occupied?.[pos]) {
      rgba[p*4+3]=0
      continue
    }
    if(occupied) occupied[pos]=1
    next[p]=head[q]
    head[q]=p
  }
  const segments=[]
  for(const {id,samples:s} of input.segments) {
    const step=selected.get(id)
    if(!step) continue
    const values=[]
    for(let i=0;i<s.length;i+=4) {
      const q=local(s[i]),a=Math.max(start(step),s[i+1]),b=Math.min(end(step),s[i+2])
      if(q<0 || a>=b) continue
      for(let p=head[q];p>=0;p=next[p]) {
        values.push(p,a-offset,b-offset,a+b===arrival[q]?rgba[p*4+3]:0)
      }
    }
    if(step.range && values.length) {
      const prior=new Set()
      for(const {samples} of segments)
        for(let i=0;i<samples.length;i+=4) if(samples[i+3]) prior.add(samples[i])
      joinFront(values,w,start(step)-offset,prior)
    }
    if(values.length) segments.push({id,samples:Uint32Array.from(values)})
  }
  if(!segments.length) throw Error(row.id+' no matching outline')
  return {id:row.id,rgba,segments,solid:true}
}

export async function createClean(whole,ink,engine,atlas) {
  if(atlas?.version!==1 || !engine?.timeline) throw Error('Incompatible outline or engine version')
  const [width,height]=whole.source.imageSize
  const inputs=new Map(ink.lines.map(({id,box,segments})=>[id,{box:[...box],segments:segments.map(s=>({
    id:s.id,samples:Uint32Array.from(s.samples)
  }))}]))
  const original=new Map(whole.steps.map(s=>[s.segmentId,s]))
  const ranges=adjustCleanSamples(whole,inputs)
  const adjusted=s=>ranges.has(s.segmentId)?{...s,range:ranges.get(s.segmentId)}:s
  for(const row of inputs.values()) row.segments.sort((a,b)=>
    start(adjusted(original.get(a.id)))-start(adjusted(original.get(b.id))))
  const cancellation=new Set(whole.shown.filter(g=>g.role==='cancellation').map(g=>g.id))
  function prepareClean(plan,singleId) {
    const single=singleId!=null, full=!single && plan.status==='whole'
    if(single && (!atlas.glyphs[singleId] || cancellation.has(singleId))) throw Error('No independent glyph for '+singleId)
    const selected=new Map(), groups=new Map()
    for(const s of plan.steps.map(adjusted).sort((a,b)=>start(a)-start(b))) {
      if(single && !s.owners.includes(singleId)) continue
      if(!full && s.owners.every(id=>cancellation.has(id))) continue
      const step=single ? s : adjusted(original.get(s.segmentId))
      if(selected.has(step.segmentId)) continue
      selected.set(step.segmentId,step)
      const id=step.renderLineId
      if(!groups.has(id)) groups.set(id,[])
      groups.get(id).push(step)
    }
    if(!selected.size) throw Error('No outline segments to play')
    const offset=full?0:start(selected.values().next().value)
    const paths=new Map()
    const lines=whole.lines.filter(l=>groups.has(l.id)).map(l=>{
      const steps=groups.get(l.id)
      const shape=single?atlas.glyphs[singleId]:atlas.lines[l.id]
      if(!shape?.d || !inputs.has(l.id)) throw Error(l.id+' missing outline or timing')
      paths.set(l.id,shape.d)
      const [x,y,w,h]=l.box
      const left=Math.max(0,x-2), top=Math.max(0,y-2)
      const box=single?shape.box:[left,top,Math.min(width,x+w+2)-left,Math.min(height,y+h+2)-top]
      return {id:l.id,box,startMs:start(steps[0])-offset,endMs:end(steps.at(-1))-offset}
    })
    const occupied=lines.length>1?new Uint8Array(width*height):null
    const cache=new Map()
    function load(line) {
      if(!cache.has(line.id)) cache.set(line.id,tile(line,inputs.get(line.id),selected,
        paths.get(line.id),single,offset,occupied,width))
      return cache.get(line.id)
    }
    return {manifest:{source:whole.source,lines},load,offset}
  }
  return prepareClean
}
