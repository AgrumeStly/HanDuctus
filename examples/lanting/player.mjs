import { assertSource, work, baseIndex, renderer, connect } from './bridge.mjs'
import { view } from './view.mjs'

const labels = {independent:'可獨立提取', approximate:'近似提取', 'connected-only':'僅可連段展示',
  unannotated:'尚未標註', whole:'全篇', range:'選段'}
const describe = g => g.role === 'cancellation' ? `${g.id} 塗墨（底字未釋）`
  : `${g.id}「${g.text}」${g.repeatIndex ? ' 第 ' + g.repeatIndex + ' 次' : ''}`
const stamp = ms => new Date(ms).toISOString().slice(ms >= 3600000 ? 11 : 14, 22)
const path = url => decodeURIComponent(url.pathname).split('/').slice(-4).join('/')
async function json(url, optional = false) {
  const res = await fetch(url, {cache:'no-store'})
  if (optional && res.status === 404) return null
  if (!res.ok) throw Error(path(url) + ' 載入失敗（' + res.status + '）')
  try { return await res.json() } catch { throw Error(path(url) + ' 不是有效 JSON') }
}

async function loadInk() {
  // Production ships a gzip stream as .bin so hosts never decode it twice.
  const res = await fetch(new URL('ink.bin', work))
  if (res.status === 404) return json(new URL('ink.json', work))
  if (!res.ok) throw Error('墨層下載失敗（' + res.status + '）')
  if (!globalThis.DecompressionStream) throw Error('請使用支援 gzip 解壓縮的新版瀏覽器')
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json()
}

let engine
function loadEngine() {
  return engine ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = renderer
    script.onload = () => typeof InkPlayback !== 'undefined' ? resolve(InkPlayback) : reject(Error('找不到 InkPlayback'))
    script.onerror = () => reject(Error('缺少 ' + path(renderer)))
    document.head.append(script)
  })
}

export class HanDuctus extends HTMLElement {
  constructor() {
    super()
    const root = this.attachShadow({mode:'open'})
    root.innerHTML = view
    this.ui = Object.fromEntries([...root.querySelectorAll('[id]')].map(el => [el.id, el]))
    this.panes = [...root.querySelectorAll('.pane')]
    this.image = root.querySelector('img')
    this.canvas = root.querySelector('canvas')
    this.fail = e => { this.ui.error.textContent = e.message }
    this.bind()
  }
  connectedCallback() {
    this.ready ??= this.init().catch(e => {
      this.ui.blank.textContent = '正文載入未完成'
      this.fail(e)
      throw e
    })
    this.ready.catch(() => {})
  }
  disconnectedCallback() { this.pause() }

  bind() {
    const u = this.ui
    const run = fn => () => Promise.resolve().then(fn).catch(this.fail)
    u.toggle.onclick = run(() => this.roll.playing ? this.pause() : this.play())
    u.replay.onclick = run(() => this.replay())
    u.seek.oninput = run(() => this.seek(Number(u.seek.value)))
    u.end.onclick = run(() => this.seek(Number(u.seek.max)))
    u.rate.onchange = () => this.roll.setRate(parseFloat(u.rate.value))
    u.all.onclick = run(() => this.select())
    u.first.onchange = run(() => this.select(u.first.value || undefined))
    u.last.onchange = run(() => this.select(u.first.value, u.last.value || u.first.value))
    u.compare.onclick = () => this.compare(!u.stage.classList.contains('split'))
    u.zoom.onchange = () => this.focusArea()
    for (const pane of this.panes) pane.onscroll = () => {
      const other = this.panes.find(p => p !== pane)
      if (!other.clientWidth || !pane.clientWidth) return
      other.scrollLeft = pane.scrollLeft
      other.scrollTop = pane.scrollTop
    }
  }

  async init() {
    const u = this.ui
    if (this.getAttribute('artist') !== '王羲之' || this.getAttribute('work') !== '蘭亭序')
      throw Error('本例僅支援王羲之《蘭亭序》神龍本')
    const issues = []
    const source = await json(new URL('source.json', work))
    assertSource(source)
    u.credits.hidden = false
    u.rights.textContent = [source.attribution, source.imageCredit, source.imageRights, source.annotationRights].join(' ')
    u.credit.href = source.imagePage
    try {
      this.image.src = new URL(source.imageRef, work)
      await this.image.decode()
      if (this.image.naturalWidth !== source.imageSize[0] || this.image.naturalHeight !== source.imageSize[1])
        throw Error('尺寸不符')
      this.hasImage = true
      u.original.hidden = u.zoom.disabled = false
      u.blank.hidden = true
    } catch (e) {
      u.blank.textContent = '來源圖版不可用'
      issues.push(source.imageRef + ' ' + e.message)
    }

    const {buildIndex} = await import('../../experiments/lanting/index/model.mjs')
    const data = await json(new URL('index.json', work), true)
    const record = data ?? await json(baseIndex)
    assertSource(record.source, data ? source : undefined)
    if (!data) issues.push('待接入 works/lanting/shenlong/index.json，現列索引端的行位。')
    this.index = buildIndex(record)
    const whole = this.index.handoff()
    this.whole = whole
    this.rows = this.index.progress().rows
    for (const g of whole.shown) {
      for (const select of [u.first, u.last]) select.add(new Option(describe(g), g.id))
    }
    u.zoom.disabled = true
    this.rows.forEach((row, i) => {
      const b = document.createElement('button')
      b.className = row.verified ? '' : 'pending'
      b.disabled = true
      b.textContent = String(i+1).padStart(2,'0')
      b.title = '第 ' + (i+1) + ' 行　' + (row.gaps[0]?.reason ?? (row.verified ? '已核' : '待核'))
      b.setAttribute('aria-label', b.title)
      b.onclick = () => this.line(i+1)
      u.lines.append(b)
    })
    const marks = whole.shown.filter(g => g.role === 'cancellation').length
    u.summary.textContent = `${this.rows.length} 行　${whole.shown.length-marks} 字次　${marks} 處塗墨　${whole.steps.length} 個推定筆段`
    u.note.textContent = '正在核對原墨與時序遮罩…'
    u.issues.textContent = whole.gaps.map(g => [g.lineId, g.occurrenceId, g.reason].filter(Boolean).join('　')).join('\n')
    u.gaps.hidden = !whole.gaps.length
    try {
      this.engine = await loadEngine()
      if (!whole.steps.length) issues.push('尚無推定筆段，待接入原墨與時序遮罩 ink.json。')
      else {
        const ink = await loadInk()
        assertSource(ink.source, source)
        this.prepare = await connect(whole, ink, this.engine)
      }
    } catch (e) { issues.push(e.message) }
    u.error.textContent = issues.join(' ')
    u.first.disabled = !whole.shown.length
    u.all.disabled = false
    for (const b of u.lines.children) b.disabled = false
    const first = this.getAttribute('from')
    const glyph = this.getAttribute('glyph')
    if (glyph) this.occurrence(glyph, Number(this.getAttribute('nth') ?? 1))
    else this.select(first ?? undefined, this.getAttribute('to') ?? first ?? undefined)
    if (this.hasAttribute('autoplay') && this.roll) await this.play()
    return this
  }

  lookup(text) { return this.index.lookup(text) }
  occurrence(text, n = 1) {
    const g = this.lookup(text)[n-1]
    if (!g || !Number.isInteger(n)) throw Error('索引未收錄該字次')
    return this.select(g.id)
  }
  line(n) {
    const row = this.rows[n-1]
    if (!row) throw Error('未知行次')
    const glyphs = this.whole.shown.filter(g => g.line === n)
    if (glyphs.length) return this.select(glyphs[0].id, glyphs.at(-1).id)
    this.select()
    this.ui.note.textContent = '第 ' + n + ' 行　' + (row.gaps[0]?.reason ?? '待標註')
    this.ui.lines.children[n-1].setAttribute('aria-pressed','true')
    this.pause()
    this.ui.transport.disabled = true
    this.roll = null
    this.compare(false)
  }
  select(first, last = first) {
    const plan = first === undefined && last === undefined ? this.whole : this.index.plan(first, last)
    const u = this.ui
    this.pause()
    this.roll = null
    this.selection = plan
    u.transport.disabled = true
    u.seek.min = u.seek.value = 0
    u.seek.max = 1
    u.clock.textContent = '— / —'
    u.first.value = first ?? ''
    u.last.value = first === last ? '' : last
    u.last.disabled = !first
    for (const opt of u.last.options) opt.disabled = opt.index > 0 && opt.index <= u.first.selectedIndex
    u.all.setAttribute('aria-pressed', String(!first))
    const {shown, steps, gaps, pendingLines} = plan
    const a = shown[0], b = shown.at(-1)
    const notes = [first && first === last && a.role === 'cancellation' ? '僅展示表層墨跡' : labels[plan.status]]
    if (first) {
      if (a.id !== first || b.id !== last) notes.push('含跨字連筆，展開至最小連段')
      notes.push(a === b ? describe(a) : describe(a) + ' 至 ' + describe(b))
      if (plan.status === 'approximate') notes.push('按推定時間切分，來源圖保留原段')
    }
    if (gaps.length) notes.push(gaps.length + ' 處缺口，僅顯示已有資料')
    if (pendingLines.length) notes.push(pendingLines.length + ' 行待核')
    u.note.textContent = notes.join('　')
    this.area = first ? shown.map(g => g.box).filter(Boolean) : []
    u.zoom.value = !first ? '1' : shown.length <= 3 ? '8' : '2'
    for (const [i, el] of [...u.lines.children].entries()) {
      el.classList.remove('active')
      el.setAttribute('aria-pressed', String(Boolean(first && i+1 >= a.line && i+1 <= b.line)))
    }
    if (this.prepare && steps.length) {
      const {manifest, load, offset} = this.prepare(plan)
      this.offset = offset
      this.roll = this.engine.mount(this.canvas, manifest, load, (t, playing) => {
        const ms = offset+t
        u.toggle.textContent = playing ? '暫停' : '播放'
        u.seek.value = ms
        u.clock.textContent = stamp(ms) + ' / ' + stamp(Number(u.seek.max))
        // 筆段間停頓與終幀仍標示最近一筆所屬行。
        const active = steps.findLast(s => s.points[0][2] <= ms)
        for (const [i, row] of this.rows.entries())
          u.lines.children[i].classList.toggle('active', !!active?.lineIds.includes(row.lineId))
      }, this.fail)
      this.roll.setRate(parseFloat(u.rate.value))
      u.seek.min = offset
      u.seek.max = offset + this.roll.durationMs
      u.transport.disabled = false
      this.seek(offset).catch(this.fail)
    }
    this.compare(Boolean(this.roll && this.hasImage))
    return plan
  }

  compare(on = true) {
    const u = this.ui
    u.compare.disabled = !this.roll || !this.hasImage
    const split = on && !u.compare.disabled
    u.stage.classList.toggle('split', split)
    u.compare.setAttribute('aria-pressed', String(split))
    u.original.hidden = !this.hasImage || (!!this.roll && !split)
    u.animation.hidden = !this.roll
    u.blank.hidden = this.hasImage || !!this.roll
    u.zoom.disabled = !u.blank.hidden
    this.focusArea()
  }
  focusArea() {
    const mark = this.shadowRoot.querySelector('mark')
    const [w,h] = this.whole.source.imageSize ?? [this.image.naturalWidth, this.image.naturalHeight]
    let x = 1, y = 0
    mark.hidden = !this.area.length
    if (!mark.hidden) {
      const left = Math.min(...this.area.map(b => b[0]))/w
      const top = Math.min(...this.area.map(b => b[1]))/h
      const right = Math.max(...this.area.map(b => b[0]+b[2]))/w
      const bottom = Math.max(...this.area.map(b => b[1]+b[3]))/h
      Object.assign(mark.style, {left:left*100+'%',top:top*100+'%',width:(right-left)*100+'%',height:(bottom-top)*100+'%'})
      x = (left+right)/2
      y = (top+bottom)/2
    }
    for (const pane of this.panes) {
      pane.firstElementChild.style.width = (Number(this.ui.zoom.value)*100)+'%'
      pane.scrollLeft = pane.scrollWidth*x - pane.clientWidth/2
      pane.scrollTop = pane.scrollHeight*y - pane.clientHeight/2
    }
  }
  get available() { return !!this.roll }
  setRate(rate) {
    const option = [...this.ui.rate.options].find(o => parseFloat(o.value) === rate)
    if (!option) throw Error('可用倍率為 0.25、0.5、1、2')
    this.ui.rate.value = option.value
    this.roll?.setRate(rate)
  }
  get timeMs() { return this.roll ? this.offset + this.roll.timeMs : null }
  pause() { this.roll?.pause() }
  async play() {
    if (!this.roll) throw Error('所選範圍無可播放的原墨與時序')
    await this.roll.play()
  }
  async seek(ms) {
    if (!this.roll) throw Error('無可用時間軸')
    return this.roll.seek(ms - this.offset)
  }
  async replay() {
    if (await this.seek(this.offset)) await this.play()
  }
}

customElements.define('han-ductus', HanDuctus)
