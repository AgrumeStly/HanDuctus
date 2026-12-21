// Only private clean samples may change. Keys are original segment IDs.
const swaps = [
  ['L21G03S05','L21G03S06'], // 哉 — Upturn at lower left before the downward turn
  ['L21G11S03','L21G11S04'], // 由 — Middle horizontal first, then central vertical into the closing stroke
]
export function adjustCleanSamples(whole, inputs) {
  const ranges = new Map()
  for (const [left,right] of swaps) {
    const index=whole.steps.findIndex(s=>s.segmentId===left)
    if(index<0) continue
    const a=whole.steps[index], b=whole.steps[index+1]
    if(b?.segmentId!==right || a.owners.length!==1 || b.owners.length!==1 ||
       a.owners[0]!==b.owners[0] || a.renderLineId!==b.renderLineId) continue
    const line=inputs.get(a.renderLineId)
    if(!line) continue
    const parts=[left,right].map(id=>line.segments.find(s=>s.id===id))
    if(!parts.every(Boolean)) continue
    // Exchange adjacent durations, retaining the lift interval and each visit.
    const shifts=[b.points.at(-1)[2]-a.points.at(-1)[2],a.points[0][2]-b.points[0][2]]
    for(const [i,step] of [a,b].entries()){
      const delta=shifts[i]
      const data=parts[i].samples.slice()
      for(let j=0;j<data.length;j+=4){
        data[j+1]+=delta
        data[j+2]+=delta
      }
      parts[i].samples=data
      ranges.set(step.segmentId,[step.points[0][2]+delta,step.points.at(-1)[2]+delta])
    }
  }
  return ranges
}
