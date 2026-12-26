// Index times are absolute. Playback starts at the beginning of the selection.
export const work = new URL('../works/lanting/shenlong/', import.meta.url)
export const renderer = new URL('./ink.js', import.meta.url)

function check(ok, message) {
  if (!ok) throw Error(message)
}

export function assertSource(source, reference, edition = {workId:'lanting', versionId:'dpm-228279'}) {
  check(source?.fictional === false && source.workId === edition.workId &&
    source.versionId === edition.versionId && source.scope === 'body' && source.timing === 'inferred',
    'Unexpected edition or test data')
  if (reference) {
    check(source.imageSize?.length === 2 && source.imageSize.every((v, i) => v === reference.imageSize[i]) &&
      source.imageRef === reference.imageRef && (!source.imageSha256 || source.imageSha256 === reference.imageSha256),
      'Image and index coordinates differ')
  }
}

const start = step => step.points[0][2]
const end = step => step.points.at(-1)[2]

// Check column ownership before loading RGBA data and timing masks.
export function connect(whole, ink, engine) {
  const expected = new Map(whole.steps.map(step => [step.segmentId, step]))
  const tiles = new Map()
  check(ink.lines.length === whole.lines.length, 'Column count differs from index')
  const lines = ink.lines.map(({id, box, rgba, segments, startMs, endMs}, i) => {
    const row = whole.lines[i]
    check(id === row.id && JSON.stringify(box) === JSON.stringify(row.box) &&
      startMs === row.startMs && endMs === row.endMs, id + ' column order, bounds or timing differ from index')
    check(Array.isArray(rgba) && rgba.every(v => Number.isInteger(v) && v >= 0 && v <= 255), id + ' invalid ink data')
    const masks = segments.map(({id:key, samples}) => {
      const step = expected.get(key)
      check(step?.renderLineId === id, key + ' missing, duplicate or misplaced segment')
      expected.delete(key)
      check(samples.every(v => Number.isInteger(v) && v >= 0 && v <= 0xffffffff), key + ' invalid mask value')
      for (let i = 0; i < samples.length; i += 4) {
        check(samples[i+1] >= start(step) && samples[i+2] <= end(step), key + ' mask exceeds segment duration')
      }
      return {id:key, samples:Uint32Array.from(samples)}
    })
    tiles.set(id, {id, rgba:Uint8ClampedArray.from(rgba), segments:masks})
    return {id, box, startMs, endMs}
  })
  check(!expected.size, 'Missing segment masks ' + [...expected.keys()].slice(0, 5).join('、'))
  const manifest = {source:whole.source, lines}
  const load = line => tiles.get(line.id)
  // Validate ink coverage and ownership before selecting a passage.
  return engine.timeline(manifest, load).seek(lines.at(-1).endMs).then(() => plan => {
    check(plan.steps.length, 'No segments in range')
    if (plan.status === 'whole') return {manifest, load, offset:0}
    const offset = start(plan.steps[0])
    const selected = new Map(plan.steps.map(step => [step.segmentId, step]))
    const parts = new Map()
    const rows = []
    for (const line of lines) {
      const tile = load(line)
      const segments = []
      const rgba = tile.rgba.slice()
      for (let p = 3; p < rgba.length; p += 4) rgba[p] = 0
      let startMs = Infinity, endMs = 0
      for (const mask of tile.segments) {
        const step = selected.get(mask.id)
        if (!step) continue
        const values = []
        const s = mask.samples
        for (let i = 0; i < s.length; i += 4) {
          const a = Math.max(s[i+1], start(step))
          const b = Math.min(s[i+2], end(step))
          if (a >= b) continue
          // Split ink at approximate boundaries in the derived mask only.
          const amount = t => {
            const u = (t - s[i+1]) / (s[i+2] - s[i+1])
            return Math.round(s[i+3] * u*u*(3-2*u))
          }
          const delta = amount(b) - amount(a)
          if (!delta) continue
          rgba[4*s[i]+3] += delta
          values.push(s[i], a-offset, b-offset, delta)
        }
        check(values.length, mask.id + ' no ink within cut')
        segments.push({id:mask.id, samples:Uint32Array.from(values)})
        startMs = Math.min(startMs, start(step)-offset)
        endMs = Math.max(endMs, end(step)-offset)
      }
      if (segments.length) {
        rows.push({id:line.id, box:line.box, startMs, endMs})
        parts.set(line.id, {id:line.id, rgba, segments})
      }
    }
    return {manifest:{source:whole.source, lines:rows}, load:line => parts.get(line.id), offset}
  })
}
