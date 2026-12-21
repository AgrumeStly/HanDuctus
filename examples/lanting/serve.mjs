// 只在本機提供範例與其資料，不列出目錄或提供工作區的其他檔案。
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname } from 'node:path'

const types = {'.mjs':'text/javascript', '.js':'text/javascript', '.html':'text/html; charset=utf-8',
  '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.bin':'application/octet-stream'}
const root = new URL('../../', import.meta.url)
const port = Number(process.argv[2] ?? 8128)
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (path === '/') return res.writeHead(302, {Location:'/examples/lanting/'}).end()
  const file = path === '/examples/lanting/' ? path+'index.html' : path
  const type = types[extname(file)]
  if (!type || (file !== '/yong.html' && !/^\/(examples\/lanting|experiments\/lanting\/(index|ink)|works\/lanting\/shenlong)\/(?:[\w-]+\/)*[\w.-]+$/.test(file)))
    return res.writeHead(404).end()
  const url = new URL(file.slice(1), root)
  try {
    const info = await stat(url)
    if (!info.isFile()) return res.writeHead(404).end()
    res.writeHead(200, {'Content-Type':type, 'Content-Length':info.size, 'Cache-Control':'no-store'})
    if (req.method === 'HEAD') return res.end()
    createReadStream(url).on('error', () => res.destroy()).pipe(res)
  } catch { res.writeHead(404).end() }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/examples/lanting/`))
