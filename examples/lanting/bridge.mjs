// 本地示例的銜接層。索引保留原時間，C 組的播放時鐘從選段起點重新計時。
export const work = new URL('../../works/lanting/shenlong/', import.meta.url)
export const baseIndex = new URL('../../experiments/lanting/index/shenlong.json', import.meta.url)
export const renderer = new URL('../../experiments/lanting/ink/ink.js', import.meta.url)

function check(ok, message) {
  if (!ok) throw Error(message)
}

export function assertSource(source, reference) {
  check(source?.fictional === false && source.workId === 'lanting' &&
    source.versionId === 'dpm-228279' && source.scope === 'body' && source.timing === 'inferred',
    '正文版本不符或屬測試資料')
  if (reference) {
    check(source.imageSize?.length === 2 && source.imageSize.every((v, i) => v === reference.imageSize[i]) &&
      source.imageRef === reference.imageRef && (!source.imageSha256 || source.imageSha256 === reference.imageSha256),
      '原圖與索引座標系不符')
  }
}

const start = step => step.points[0][2]
const end = step => step.points.at(-1)[2]

// 載入 C 組逐行 RGBA 與時序遮罩，先核對每個筆段只由一行持有。
export function connect(whole, ink, engine) {
  const expected = new Map(whole.steps.map(step => [step.segmentId, step]))
  const tiles = new Map()
  check(ink.lines.length === whole.lines.length, '顯墨行數與索引不符')
  const lines = ink.lines.map(({id, box, rgba, segments, startMs, endMs}, i) => {
    const row = whole.lines[i]
    check(id === row.id && JSON.stringify(box) === JSON.stringify(row.box) &&
      startMs === row.startMs && endMs === row.endMs, id + ' 行序、行框或時間與索引不符')
    check(Array.isArray(rgba) && rgba.every(v => Number.isInteger(v) && v >= 0 && v <= 255), id + ' 原墨無效')
    const masks = segments.map(({id:key, samples}) => {
      const step = expected.get(key)
      check(step?.renderLineId === id, key + ' 筆段缺失、重複或錯行')
      expected.delete(key)
      check(samples.every(v => Number.isInteger(v) && v >= 0 && v <= 0xffffffff), key + ' 遮罩數值無效')
      for (let i = 0; i < samples.length; i += 4) {
        check(samples[i+1] >= start(step) && samples[i+2] <= end(step), key + ' 遮罩超出筆段時間')
      }
      return {id:key, samples:Uint32Array.from(samples)}
    })
    tiles.set(id, {id, rgba:Uint8ClampedArray.from(rgba), segments:masks})
    return {id, box, startMs, endMs}
  })
  check(!expected.size, '缺少筆段遮罩 ' + [...expected.keys()].slice(0, 5).join('、'))
  const manifest = {source:whole.source, lines}
  const load = line => tiles.get(line.id)
  // 讓 C 組核對完整墨量與跨行歸屬，選段不得掩蓋底本錯誤。
  return engine.timeline(manifest, load).seek(lines.at(-1).endMs).then(() => plan => {
    check(plan.steps.length, '此範圍無筆段')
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
          // 跨過近似切點的像素按 C 組曲線分配墨量，只修改衍生遮罩。
          const amount = t => {
            const u = (t - s[i+1]) / (s[i+2] - s[i+1])
            return Math.round(s[i+3] * u*u*(3-2*u))
          }
          const delta = amount(b) - amount(a)
          if (!delta) continue
          rgba[4*s[i]+3] += delta
          values.push(s[i], a-offset, b-offset, delta)
        }
        check(values.length, mask.id + ' 切點內無可顯墨跡')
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
