// The clock is editorial. Keep the work duration stable while allowing time for
// dots, entries, turns and exits. A lift is never interpolated as a stroke.
const clamp=x=>Math.min(1,Math.max(0,x))
export function measure(g){
  if(g.layers)return {...g,strokes:g.layers,edges:[]}
  const edges=[],strokes=[]
  let t=0,oldLength=0
  for(const [stroke,path] of g.paths.entries()){
    const start=t,first=edges.length
    for(let i=0;i<path.length-1;i++){
      const a=path[i],b=path[i+1]
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
      oldLength+=Math.max(1,len)
      if(!len)continue
      const prev=path[i-1]
      let bend=0
      if(prev){
        const u=a[0]-prev[0],v=a[1]-prev[1]
        bend=clamp((1-(dx*u+dy*v)/(len*Math.hypot(u,v)||1))*.5)
      }
      const dt=len+Math.min(5,len)*bend
      edges.push({a,b,dx,dy,len2:len*len,t,dt,stroke})
      t+=dt
    }
    const travel=t-start
    const weighted=Math.max(.19*g.box[3],travel)
    for(let j=first;j<edges.length;j++){
      const e=edges[j]
      e.t=start+(e.t-start)*weighted/travel
      e.dt*=weighted/travel
    }
    t=start+weighted
    const name=g.names?.[stroke]||'筆畫'
    strokes.push({number:stroke+1,name,start,end:t,from:path[0],to:path.at(-1)})
    const lift=.12*g.box[3]
    oldLength+=lift
    t+=lift
  }
  const duration=Math.max(.7,oldLength/g.box[3]*.62)
  for(const s of strokes){
    s.start=s.start/t*duration
    s.end=s.end/t*duration
  }
  return {...g,edges,strokes,total:t,duration}
}

// Each source pixel may belong to multiple passages. Assign the dense cores
// first. For ragged perimeters, travel through ink instead of across blank gaps.
export function schedule(g,pixels){
  const [x,y,w,h]=g.box
  const events=[],cells=new Array(w*h),cost=new Float32Array(w*h).fill(Infinity)
  for(let i=0;i<w*h;i++){
    const offset=i*4+3,alpha=pixels.data[offset]
    if(!alpha)continue
    const px=x+i%w+.5,py=y+Math.floor(i/w)+.5
    let min=Infinity,nearest=0,owner=0,previous=-1,best=Infinity
    const visits=[],owners=[]
    for(const {a,b,t,dt,stroke,dx,dy,len2} of g.edges){
      const u=clamp(((px-a[0])*dx+(py-a[1])*dy)/len2)
      const d=(px-a[0]-u*dx)**2+(py-a[1]-u*dy)**2
      const r=Math.max(1,a[2]+u*(b[2]-a[2]))
      const time=(t+u*dt)/g.total
      if(d<min){min=d;nearest=time;owner=stroke}
      if(d>=.64*r*r){previous=-1;continue}
      if(previous!==stroke){
        visits.push(time);owners.push(stroke)
        previous=stroke;best=d
      }else if(d<best){
        visits[visits.length-1]=time
        best=d
      }
    }
    if(visits.length)cost[i]=Math.sqrt(min)
    const event={offset,alpha,visits,owners,nearest,owner}
    cells[i]=event
    events.push(event)
  }
  function extend(i,j,d){
    if(cost[j]+d>=cost[i]||!cells[j])return
    cost[i]=cost[j]+d
    cells[i].owner=cells[j].owner
    cells[i].nearest=cells[j].nearest
  }
  for(const direction of [1,-1,1,-1]){
    for(let j=0;j<events.length;j++){
      const e=events[direction===1?j:events.length-1-j]
      if(e.visits.length)continue
      const i=(e.offset-3)/4
      const up=i-w*direction
      extend(i,up,1)
      if(i%w){extend(i,up-1,1.414);if(direction===1)extend(i,i-1,1)}
      if(i%w!==w-1){extend(i,up+1,1.414);if(direction===-1)extend(i,i+1,1)}
    }
  }
  for(const e of events){
    if(!e.visits.length){e.visits.push(e.nearest);e.owners.push(e.owner)}
  }
  return {events,pixels}
}

// Restrict soft transitions to the lift gap so that a settled pass never
// reveals the next branch. At a crossing retain a new event on every visit.
export function render(g,plan,seconds,focus=-1){
  const p=seconds/g.duration
  const scale=Math.max(100,g.total/(.048*g.box[3]))
  const data=plan.pixels.data
  for(const {offset,alpha,visits,owners} of plan.events){
    let level=0,accent=0
    for(let j=0;j<visits.length;j++){
      const ink=clamp((p-visits[j])*scale)
      level+=ink*(visits.length===1?1:j===0 ? .8 : .2/(visits.length-1))
      if(owners[j]===focus)accent=Math.max(accent,ink)
    }
    data[offset-3]=165*accent
    data[offset-2]=48*accent
    data[offset-1]=24*accent
    data[offset]=alpha*Math.max(level,accent)
  }
  return plan.pixels
}
