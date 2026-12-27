import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {stat,readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript',
  '.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png',
  '.webp':'image/webp','.bin':'application/octet-stream','.gz':'application/gzip','.svg':'image/svg+xml'}
export function serve(port=8130, start='/'){
  const root=new URL('../',import.meta.url)
  port=Number(process.argv[2]??port)
  createServer(async(req,res)=>{
    let path=req.url.split('?')[0]
    if(path==='/' && start!=='/' && !req.url.includes('?'))return res.writeHead(302,{Location:start}).end()
    if(path.endsWith('/'))path+='index.html'
    const type=types[extname(path)]
    if(!type || !/^\/(index\.html|(?:assets|examples|works|player)\/(?:[\w-]+\/)*[\w.-]+)$/.test(path))return res.writeHead(404).end()
    const file=new URL(path.slice(1),root)
    try{
      if(path==='/works/catalog.json'&&!process.argv.includes('--web')){
        const local=new URL('works/local25/catalog.json',root)
        const extra=await readFile(local,'utf8').catch(error=>{
          if(error.code!=='ENOENT')throw error
        })
        if(extra){
          const catalog=JSON.parse(await readFile(file,'utf8'))
          for(const w of JSON.parse(extra).works){
            const i=catalog.works.findIndex(x=>x.workId===w.workId&&x.versionId===w.versionId)
            if(i<0)catalog.works.push(w)
            else catalog.works[i]=w
          }
          const body=Buffer.from(JSON.stringify(catalog))
          return res.writeHead(200,{'Content-Type':type,'Content-Length':body.length,'Cache-Control':'no-store'}).end(req.method==='HEAD'?undefined:body)
        }
      }
      const info=await stat(file)
      if(!info.isFile())return res.writeHead(404).end()
      res.writeHead(200,{'Content-Type':type,'Content-Length':info.size,'Cache-Control':'no-store'})
      if(req.method==='HEAD')return res.end()
      createReadStream(file).on('error',()=>res.destroy()).pipe(res)
    }catch{res.writeHead(404).end()}
  }).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+start))
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)serve()
