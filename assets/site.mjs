const base = new URL('../', import.meta.url)
const url = path => new URL(path, base).href
const repo = 'https://github.com/AgrumeStly/HanDuctus'
const main = document.querySelector('main')
const params = new URLSearchParams(location.search)
const route = location.pathname.match(/\/examples\/([^/]+)\//)?.[1]
const id = params.get('work') || route
const href = w => url('?work='+encodeURIComponent(w.workId)+'&version='+encodeURIComponent(w.versionId))
const number = i => String(i+1).padStart(2,'0')
const data = (w,file) => url('works/'+w.directory+file)

async function read(path){
  const response = await fetch(path)
  if(!response.ok) throw Error('無法讀取 '+path)
  return response.json()
}

// The plate contains two rows of ten forms, each labelled with its occurrence ID.
async function linkForms(work){
  const plate=main.querySelector('.forms')
  const response=await fetch(url('assets/zhi.svg'))
  if(!response.ok)return
  const ids=(await response.text()).match(/L\d+G\d+/g)
  if(ids?.length!==20)return
  plate.innerHTML=ids.map((id,i)=>`<a href="${href(work)}&from=${id}"
    aria-label="第 ${i+1} 個之，${id}" title="${id}"
    style="background-position:${i%10*100/9}% ${i<10?0:100}%"></a>`).join('')
}

function catalogue(works){
  const total = works.reduce((n,w)=>n+w.occurrences,0)
  const featured=works.find(w=>w.workId==='lanting' && w.versionId==='dpm-228279')
  main.innerHTML = `
    <section class="hero">
      ${featured?`<div class="scroll"><img src="${data(featured,featured.cover)}" alt="蘭亭序神龍本局部" fetchpriority="high"></div>
      <a class="legend" href="${href(featured)}">王羲之　蘭亭序<span>神龍本局部</span></a>`:''}
      <div class="lead">
        <small>中國歷代書法動態資料庫</small>
        <h1>漢跡譜</h1>
        <p>據館藏圖版，按作品、版本與字次編目。<br>展卷觀其全貌，循筆細讀一字。</p>
        <div class="actions"><a class="enter" href="#collection">瀏覽作品　↓</a><a href="#about">編纂凡例</a></div>
      </div>
    </section>
    <section id="collection">
    <div class="filter"><div class="heading"><h2>作品目錄</h2><div id="filters" role="group" aria-label="按書體篩選"></div></div>
    <label class="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg><input type="search" placeholder="搜尋作品、書家或館藏" aria-label="搜尋作品、書家或館藏"></label></div>
    <div class="grid">${works.map((w,i)=>`
      <article>
        <a href="${href(w)}"><div class="cover"><img loading="lazy" src="${data(w,w.cover)}" style="object-position:${w.focus}" alt="${w.title}局部"></div>
        <div class="caption"><small>圖版 ${number(i)}　／　${w.script}　·　${w.source.type}</small><span>${w.status}</span></div>
        <h3>${w.title}<b>↗</b></h3>
        <p>${w.author}　·　${w.edition}</p></a>
        <p class="holding"><a href="${w.source.url}">${w.source.collection}　${w.source.accession} ↗</a></p>
        <div class="facts">${w.lines} 行　${w.occurrences} 字次　${w.gaps?w.gaps+' 缺位':w.cancellations?w.cancellations+' 處塗墨':''}
        <a href="${href(w)}&from=${w.samples[0][0]}">試讀「${w.samples[0][1]}」 →</a></div>
        <div class="credit">${credit(w)}</div>
      </article>`).join('')}</div><p id="empty" role="status" hidden>查無作品，請更換關鍵字或書體。</p></section>
    ${featured?`<section id="study">
      <small>字例對讀　／　王羲之《蘭亭序》神龍本</small>
      <h2>一卷二十「之」</h2>
      <p>依釋文次序排列。點選字形，對照原卷中的位置與前後筆勢。</p>
      <div class="forms"><a href="${href(featured)}&from=L01G11"><img src="${url('assets/zhi.svg')}" alt="神龍本中依序出現的二十個之字"></a></div>
    </section>`:''}
    <section id="about">
      <div><small>關於漢跡譜</small><h2>編纂凡例</h2>
      <p>漢跡譜是中國歷代書法數位化開源計畫，現收錄 ${works.length} 個版本，共 ${works.reduce((n,w)=>n+w.lines,0)} 行、${total} 個可見字位。缺位另計。${works.some(w=>w.format==='album')?'本機精修版含殘字與原作勾銷，圖版及衍生資料各依版本著錄。':''}</p>
      <a href="${repo}/blob/main/examples/README.md">開發者指南 ↗</a>　<a href="${repo}/blob/main/CITATION.cff">引用資料 ↗</a></div>
      <dl>
        <dt>底本</dt><dd>依收藏機構著錄，分記書家、版本、館藏號及圖版來源。摹者歸屬或刻拓年代有疑義時，於作品頁附記。</dd>
        <dt>字次</dt><dd>同字重出，分別編號。字碼 L01G11 指第一行第十一個位置。各冊依版本保留頁碼、欄位及字碼。於「釋文索引」查字，或勾選「選段」後依次點選首尾兩字。</dd>
        <dt>筆序</dt><dd>依圖版所見的筆畫、牽絲及交疊推定顯墨次序。播放節奏供對讀參考，書寫時的速度與力度無從確知。</dd>
      </dl>
    </section>`
  if(featured)linkForms(featured).catch(console.warn)
  const search = main.querySelector('input')
  const filters = main.querySelector('#filters')
  let script = '全部'
  function update(){
    const q = search.value.trim().toLowerCase()
    for(const b of filters.children)b.setAttribute('aria-pressed',b.textContent===script)
    main.querySelectorAll('article').forEach((card,i)=>{
      const w=works[i]
      const match=[w.author,w.title,w.edition,w.source.collection,w.source.accession,w.source.identifier,w.script,w.source.type,w.workId]
      card.hidden=(script!=='全部' && script!==w.script)||!match.join(' ').toLowerCase().includes(q)
    })
    document.querySelector('#empty').hidden=!!main.querySelector('article:not([hidden])')
  }
  for(const name of new Set(['全部',...works.map(w=>w.script)])){
    const button=document.createElement('button')
    button.textContent=name
    button.onclick=()=>{script=name;update()}
    filters.append(button)
  }
  search.oninput=update
  update()
  document.getElementById(location.hash.slice(1))?.scrollIntoView()
}

function credit(w){
  const s=w.source
  return s.derivativeCredit || s.imageCredit
}

async function viewer(w,works,version,params){
  if(!w)throw Error('找不到此作品版本')
  const mode=['ink','rubbing'].includes(params.get('mode'))?'ink':'clean'
  const layout=document.createElement('div')
  layout.innerHTML=`
    <div class="intro reader"><div><small><a href="${url('index.html#collection')}">作品目錄</a>　／　圖版 ${number(works.indexOf(w))}　·　${w.script}　·　${w.source.type}</small>
    <h1>${w.title}</h1><p>${w.author}　·　${w.edition}　<span>${w.lines} 行　${w.occurrences} 字次　·　${w.status}</span></p></div>
    <select aria-label="切換作品">${works.map(v=>`<option value="${href(v)}" ${v===w?'selected':''}>${v.author} · ${v.title}${works.some(other=>other!==v&&other.title===v.title)?' · '+v.edition:''}</option>`).join('')}</select></div>
    <div class="edition"><a href="#record">${w.source.collection}　${w.source.accession}　↓</a>
    <a href="${w.source.imagePage}">圖版來源 ↗</a></div>
    <div id="mount"></div>
    <section id="record"><h2>版本著錄</h2>
      <dl>
        <dt>館藏</dt><dd><a href="${w.source.url}">${w.source.collection}　${w.source.accession}　↗</a></dd>
        <dt>題名</dt><dd>${w.source.title}</dd>
        <dt>考證</dt><dd>${w.source.attribution}</dd>
        <dt>圖版</dt><dd>${credit(w)}　<a href="${w.source.imagePage}">圖版來源 ↗</a></dd>
        <dt>引用</dt><dd>AgrumeStly，《漢跡譜》v${version}，${w.author}《${w.title}》，${w.edition}（${w.workId} / ${w.versionId}）。引用個別字例時，請另註字碼及顯示模式。</dd>
      </dl>
      <details><summary>圖版與衍生資料使用條件</summary><p>${w.source.imageRights} ${w.source.annotationRights}</p></details>
      <a href="${data(w,'source.json')}">來源記錄 ↗</a>　<a href="${data(w,'index.json')}">字次索引 ↗</a>
    </section>`
  const first=!main.querySelector('#mount')
  if(first)main.replaceChildren(...layout.children)
  if(w.source.workId!==w.workId || w.source.versionId!==w.versionId)throw Error('來源版本與目錄不符')
  const {mount}=await import('./reader.mjs')
  await mount(document.querySelector('#mount'),w,params.get('from'),data(w,''),mode,params.get('to'))
  if(!first){
    for(const selector of ['.intro > div','.edition','#record']){
      main.querySelector(selector).replaceWith(layout.querySelector(selector))
    }
    main.querySelector('.intro select').value=href(w)
  }
  document.title=w.title+' · 漢跡譜'
  if(location.hash==='#record')document.querySelector('#record').scrollIntoView()
}

async function start(){
  const catalog=await read(url('works/catalog.json'))
  const home=id?url('index.html'):''
  main.insertAdjacentHTML('beforebegin',`<header id="home"><a class="brand" href="${home}#home"><i>漢</i>漢跡譜 <em>HanDuctus</em></a>
    <nav><a href="${home}#home">首頁</a><a href="${home}#collection">作品目錄</a><a href="${home}#study">字例對讀</a><a href="${home}#about">凡例</a><a href="${repo}">GitHub ↗</a></nav></header>`)
  function markPage(){
    const section=id?'#collection':location.hash||'#home'
    for(const a of document.querySelectorAll('nav a'))a.setAttribute('aria-current',a.hash===section?'location':'false')
  }
  markPage()
  window.addEventListener('hashchange',markPage)
  main.insertAdjacentHTML('afterend',`<footer><span>筆序與節奏依圖版推定，實際運筆力度與速度未詳。</span>
    <span><a href="${repo}">GitHub ↗</a>　<a href="${url('works/catalog.json')}">資料目錄　v${catalog.version} ↗</a></span></footer>`)
  const works=catalog.works
  const current=works.find(w=>w.workId===id&&(!params.has('version')||w.versionId===params.get('version')))
  await Promise.all((id?[current].filter(Boolean):works).map(async w=>w.source=await read(data(w,'source.json'))))
  if(!id)return catalogue(works)
  await viewer(current,works,catalog.version,params)
  const select=main.querySelector('.intro select')
  let active=current
  let queue=Promise.resolve()
  function switchTo(target,push){
    select.disabled=true
    queue=queue.then(async()=>{
      const q=target.searchParams
      const next=works.find(w=>w.workId===q.get('work')&&(!q.has('version')||w.versionId===q.get('version')))
      if(!next)throw Error('找不到此作品版本')
      next.source??=await read(data(next,'source.json'))
      await viewer(next,works,catalog.version,q)
      active=next
      if(push)history.pushState(null,'',target)
    }).catch(error=>{
      select.value=href(active)
      main.querySelector('#mount').playback.player.ui.error.textContent=error.message
    }).finally(()=>{select.disabled=false})
  }
  select.onchange=()=>{
    const target=new URL(select.value)
    if(main.querySelector('#mount').playback.player.ui.ink.getAttribute('aria-pressed')==='true'||
      (active.format==='album'&&new URL(location.href).searchParams.get('mode')==='ink')){
      target.searchParams.set('mode','ink')
    }
    switchTo(target,true)
  }
  window.addEventListener('popstate',()=>{
    const target=new URL(location.href)
    if((target.searchParams.get('work')||route)!==active.workId||
       (target.searchParams.has('version')&&target.searchParams.get('version')!==active.versionId)){
      if(!target.searchParams.has('work'))target.searchParams.set('work',route)
      switchTo(target,false)
    }
  })
}
start().catch(error=>{
  const message=document.createElement('p')
  message.textContent=error.message+'。'
  const back=document.createElement('a')
  back.href=url('index.html#collection')
  back.textContent='返回作品目錄'
  main.replaceChildren(message,back)
})
