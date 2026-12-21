import { assertSource, work, renderer, connect } from './bridge.mjs'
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
    for (const mode of ['clean','ink']) u[mode].onclick = run(() => this.setMode(mode))
    for (const format of ['svg','png']) u[format].onclick = run(() => this.download(format))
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

    const {buildIndex} = await import('./model.mjs')
    const record = await json(new URL('index.json', work))
    assertSource(record.source, source)
    this.index = buildIndex(record)
    const whole = this.index.handoff()
    this.whole = whole
    this.rows = this.index.progress().rows
    for (const g of whole.shown) {
      if (g.role === 'cancellation') continue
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
      if (!whole.steps.length) issues.push('尚無推定筆段，待接入原墨與時序遮罩 ink.bin。')
      else {
        const ink = await loadInk()
        assertSource(ink.source, source)
        this.prepare = await connect(whole, ink, this.engine)
        this.mode = 'ink'
        try {
          const atlas = await json(new URL('clean/glyphs.json',work), true)
          if (atlas?.version !== 1) throw Error('純黑字形尚未就緒')
          this.atlas = atlas
          const {createClean} = await import('./clean.mjs')
          this.prepareClean = await createClean(whole,ink,this.engine,atlas)
          if (typeof this.prepareClean !== 'function') throw Error('純黑時序不可用')
          if (this.getAttribute('mode') !== 'ink' && !location.pathname.endsWith('/check.html')) this.mode = 'clean'
          u.clean.disabled = false
        } catch (e) { u.availability.textContent = '使用原墨 · '+e.message }
        u.ink.disabled = false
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
    if (first === 'L25G07' || last === 'L25G07') throw Error('未釋塗墨不可作為字例')
    const plan = first === undefined && last === undefined ? this.whole : this.index.plan(first, last)
    const u = this.ui
    this.requested = [first,last]
    this.singleId = first === last ? first : undefined
    const glyph = this.atlas?.glyphs?.[this.singleId]
    let prepared
    if (this.mode === 'clean') {
      try {
        if (this.singleId && !glyph?.d) throw Error('缺少獨立字形')
        prepared = this.prepareClean(plan,this.singleId)
      } catch (e) {
        this.mode = 'ink'
        u.availability.textContent = '已回原墨 · '+e.message
      }
    }
    const black = this.mode === 'clean'
    for (const m of ['ink','clean']) u[m].setAttribute('aria-pressed',String(m===this.mode))
    u.animation.classList.toggle('black',black)
    u.animation.querySelector('figcaption').textContent = '推定筆順　'+(black?'純黑整理':'原墨顯現')
    u.svg.disabled = u.png.disabled = !glyph?.d
    u.exportHint.textContent = !this.singleId ? '選擇起點並將終點留為單字，即可匯出純黑終稿。'
      : !glyph?.d ? '此字尚無純黑終稿。' : ['匯出純黑單字終稿',this.singleId,glyph.inferred?'推定整理':'',glyph.note].filter(Boolean).join(' · ')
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
    if (black && this.singleId) {
      notes.splice(0,1,'獨立字形',describe(shown.find(g=>g.id===first)),'原墨'+labels[plan.status])
    } else if (first) {
      if (a.id !== first || b.id !== last) notes.push('含跨字連筆，展開至最小連段')
      notes.push(a === b ? describe(a) : describe(a) + ' 至 ' + describe(b))
      if (plan.status === 'approximate') notes.push('按推定時間切分，來源圖保留原段')
    }
    if (gaps.length) notes.push(gaps.length + ' 處缺口，僅顯示已有資料')
    if (pendingLines.length) notes.push(pendingLines.length + ' 行待核')
    u.note.textContent = notes.join('　')
    this.area = first ? shown.map(g => g.box).filter(Boolean) : []
    if (black && glyph) this.area = [glyph.box]
    u.zoom.value = !first ? '1' : shown.length <= 3 ? '8' : '2'
    for (const [i, el] of [...u.lines.children].entries()) {
      el.classList.remove('active')
      el.setAttribute('aria-pressed', String(Boolean(first && i+1 >= a.line && i+1 <= b.line)))
    }
    if (this.prepare && steps.length) {
      const {manifest, load, offset} = prepared ?? this.prepare(plan)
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
  async setMode(mode) {
    if (mode !== 'ink' && !(mode === 'clean' && this.prepareClean)) throw Error('版本不可用')
    if (mode === this.mode) return
    const playing = this.roll.playing
    const progress = this.roll.timeMs / this.roll.durationMs
    const split = this.ui.stage.classList.contains('split')
    this.mode = mode
    this.ui.availability.textContent = ''
    this.select(...this.requested)
    this.compare(split)
    if (await this.seek(this.offset+progress*this.roll.durationMs) && playing) await this.play()
  }

  async exportGlyph(format='svg', id=this.singleId) {
    const g = this.atlas?.glyphs?.[id]
    if (!g?.d || id==='L25G07') throw Error('請選擇已有純黑字形的單字')
    const [x,y,w,h] = g.box
    const pad = Math.ceil(Math.max(w,h)*0.08)+1
    const width = w+2*pad, height = h+2*pad
    if (format==='svg') {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
      svg.setAttribute('viewBox',[x-pad,y-pad,width,height].join(' '))
      const path = document.createElementNS(svg.namespaceURI,'path')
      path.setAttribute('fill','#000')
      path.setAttribute('fill-rule','evenodd')
      path.setAttribute('d',g.d)
      svg.append(path)
      return new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'})
    }
    if (format!=='png') throw Error('僅支援 svg 或 png')
    const scale = 4096/Math.max(width,height)
    const c = document.createElement('canvas')
    c.width = Math.round(width*scale)
    c.height = Math.round(height*scale)
    const ctx = c.getContext('2d')
    ctx.scale(scale,scale)
    ctx.translate(pad-x,pad-y)
    ctx.fillStyle = '#000'
    ctx.fill(new Path2D(g.d),'evenodd')
    return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('PNG 編碼失敗'))))
  }
  async download(format) {
    const id = this.singleId
    const blob = await this.exportGlyph(format,id)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '神龍本-'+this.whole.shown.find(g=>g.id===id).text+'-'+id+'.'+format
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }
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
