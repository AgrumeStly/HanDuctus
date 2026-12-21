import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { buildIndex } from '../../experiments/lanting/index/model.mjs'
import engine from '../../experiments/lanting/ink/ink.js'
import { assertSource, connect } from './bridge.mjs'

const sample = JSON.parse(await readFile(new URL('../../experiments/lanting/index/fixture.json', import.meta.url)))
const index = buildIndex(sample)
const whole = index.handoff()
// 僅供 Node 測試，每個虛構筆段分配一點，和正式頁完全分離。
const ink = {lines:whole.lines.map(row => {
  const rgba = Array(row.box[2] * row.box[3] * 4).fill(0)
  const segments = row.segmentIds.map((id, i) => {
    const {points} = whole.steps.find(s => s.segmentId === id)
    rgba[4*i+3] = 200
    return {id, samples:[i, points[0][2], points.at(-1)[2], 200]}
  })
  return {...row, segments, rgba}
})}

test('正式版本拒收虛構索引', () => assert.throws(() => assertSource(sample.source)))
test('跨行共用筆段、缺行、拖曳與終幀', async () => {
  const prepare = await connect(whole, ink, engine)
  const {manifest,load} = prepare(whole)
  const roll = engine.timeline(manifest, load)
  assert.ok(whole.gaps.length)
  await roll.seek(roll.durationMs)
  const final = roll.frame.slice()
  assert.equal(final.filter(v => v === 200).length, whole.steps.length)
  await roll.seek(0)
  assert.ok(roll.frame.every(v => !v))
  for (const step of whole.steps) await roll.seek(step.points.at(-1)[2])
  assert.deepEqual(roll.frame, final)
})
test('重字、近似切點、連段與獨立字，底本保持不變', async () => {
  const before = structuredClone(ink)
  const prepare = await connect(whole, ink, engine)
  const [first,second] = index.lookup('甲')
  assert.notEqual(first.id, second.id)
  for (const [id, status] of [[first.id,'independent'],[second.id,'approximate'],['g3','connected-only']]) {
    const plan = index.plan(id)
    assert.equal(plan.status,status)
    const {manifest,load,offset} = prepare(plan)
    const roll = engine.timeline(manifest, load)
    assert.equal(roll.durationMs+offset, plan.steps.at(-1).points.at(-1)[2])
    await roll.seek(roll.durationMs)
    if (id === second.id) assert.ok(roll.frame.some(v => v > 0 && v < 200))
    if (id === 'g3') assert.deepEqual(plan.shown.map(g => g.id), ['g2','g3','g4'])
  }
  assert.deepEqual(ink,before)
})
test('拒絕缺失、錯行、時序錯置與墨量不符', async () => {
  for (const change of [
    row => row.segments.pop(), row => row.id = 'wrong',
    row => row.segments[0].samples[2] += 1, row => row.rgba[3]--
  ]) {
    const copy = structuredClone(ink)
    change(copy.lines[0])
    await assert.rejects(async () => connect(whole,copy,engine))
  }
})
