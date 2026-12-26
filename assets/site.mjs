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

function catalogue(works){
  const total = works.reduce((n,w)=>n+w.occurrences,0)
  main.innerHTML = `
    <div class="intro"><div><small>COLLECTION</small><h1>作品目錄</h1>
    <p>從原圖讀全篇，循筆路看一字。選取同一字的不同位置，比對寫法與連帶。</p></div>
    <div class="count">${works.length} 個版本　／　${total} 字次</div></div>
    <div class="filter"><div id="filters"></div><input type="search" placeholder="搜尋作品、書家或館藏" aria-label="搜尋作品、書家或館藏"></div>
    <div class="grid">${works.map((w,i)=>`
      <article>
        <a href="${href(w)}"><div class="cover"><img src="${data(w,w.cover)}" style="object-position:${w.focus}" alt="${w.title}局部"></div>
        <div class="caption"><small>NO. ${number(i)}　/　${w.script}　·　${w.source.type}</small><span>${w.status}</span></div>
        <h2>${w.title}<b>↗</b></h2>
        <p>${w.author}　·　${w.edition}</p></a>
        <div class="facts">${w.lines} 行　${w.occurrences} 字次　${w.gaps?w.gaps+' 缺位':w.cancellations?w.cancellations+' 處塗墨':''}
        <a href="${href(w)}&from=${w.samples[0][0]}">試讀「${w.samples[0][1]}」 →</a></div>
        <div class="credit">${credit(w)}　<a href="${w.source.url}">館藏著錄 ↗</a></div>
      </article>`).join('')}</div><p id="empty" hidden>查無作品，請更換關鍵字或書體。</p>`
  const search = main.querySelector('input')
  const filters = main.querySelector('#filters')
  let script = '全部'
  function update(){
    const q = search.value.trim().toLowerCase()
    for(const b of filters.children)b.setAttribute('aria-pressed',b.textContent===script)
    main.querySelectorAll('article').forEach((card,i)=>{
      const w=works[i]
      const match=[w.author,w.title,w.edition,w.source.collection,w.source.accession,w.source.identifier,w.script,w.workId]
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
}

function credit(w){
  const s=w.source
  return s.derivativeCredit || s.collection+' '+s.accession+' · '+s.imageCredit
}

async function viewer(w,works){
  if(!w)throw Error('找不到此作品版本')
  document.title=w.title+' · 漢跡譜'
  main.innerHTML=`
    <div class="intro reader"><div><small>NO. ${number(works.indexOf(w))}　/　${w.script}　·　${w.source.type}</small>
    <h1>${w.title}</h1><p>${w.author}　·　${w.edition}　／　${w.lines} 行　${w.occurrences} 字次　·　${w.status}</p></div>
    <select aria-label="切換作品">${works.map(v=>`<option value="${href(v)}" ${v===w?'selected':''}>${v.title} · ${v.edition}</option>`).join('')}</select></div>
    <div id="mount"></div>
    <div class="credit">${credit(w)}　<a href="${w.source.url}">館藏著錄 ↗</a></div>
    <details><summary>版本與圖版使用條件</summary><p>${w.source.attribution}</p>
    <p>${w.source.imageRights} ${w.source.annotationRights}</p>
    <a href="${data(w,'source.json')}">來源記錄</a>　<a href="${data(w,'index.json')}">字次索引</a></details>`
  main.querySelector('select').onchange=e=>location.assign(e.target.value)
  if(w.source.workId!==w.workId || w.source.versionId!==w.versionId)throw Error('來源版本與目錄不符')
  const {mount}=await import('./reader.mjs')
  await mount(document.querySelector('#mount'),w,params.get('from'),data(w,''))
}

async function start(){
  const catalog=await read(url('works/catalog.json'))
  main.insertAdjacentHTML('beforebegin',`<header><a class="brand" href="${url('index.html')}"><i>漢</i>漢跡譜 <em>HanDuctus</em></a>
    <nav><a href="${url('index.html')}">作品目錄</a><a href="${repo}">GitHub ↗</a></nav></header>`)
  main.insertAdjacentHTML('afterend',`<footer><span>筆序與節奏依圖版推定，實際運筆力度與速度未詳。</span>
    <a href="${url('works/catalog.json')}">資料目錄　v${catalog.version} ↗</a></footer>`)
  const works=catalog.works
  const current=works.find(w=>w.workId===id&&(!params.has('version')||w.versionId===params.get('version')))
  await Promise.all((id?[current].filter(Boolean):works).map(async w=>w.source=await read(data(w,'source.json'))))
  if(id)await viewer(current,works)
  else catalogue(works)
}
start().catch(error=>{
  const message=document.createElement('p')
  message.textContent=error.message+'。'
  const back=document.createElement('a')
  back.href=url('index.html')
  back.textContent='返回作品目錄'
  main.replaceChildren(message,back)
})
