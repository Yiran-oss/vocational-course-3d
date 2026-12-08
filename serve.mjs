/**
 * 单端口网关：托管 web/dist + 反代 /vapi + 转发 /vws（WebSocket upgrade）。
 * 仓库原先没有部署产物，这个脚本补齐「一条命令跑起整个 demo」。
 *
 *   node serve.mjs [端口]        默认 8088
 *   API_PORT=9200 node serve.mjs
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'

const GW = Number(process.argv[2] || process.env.GW_PORT || 8088)
// 默认只监听回环，公网由 Caddy 反代；需要直连时显式设置 HOST=0.0.0.0
const HOST = process.env.HOST || '127.0.0.1'
const APP = process.env.APP || path.resolve(import.meta.dirname, 'web/dist')
const API_PORT = Number(process.env.API_PORT || 9200)
const API_HOST = process.env.API_HOST || '127.0.0.1'
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname.startsWith('/vapi')) {
    const upstream = http.request(
      { host: API_HOST, port: API_PORT, path: '/api' + url.pathname.slice(5) + url.search, method: req.method, headers: req.headers },
      (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) },
    )
    upstream.on('error', () => { res.writeHead(502); res.end('{"error":"api upstream down"}') })
    req.pipe(upstream)
    return
  }
  let file = url.pathname.replace(/^\/v/, '')
  if (!file || file === '/') file = '/index.html'
  const abs = path.normalize(path.join(APP, file))
  if (!abs.startsWith(APP) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    return res.end(fs.readFileSync(path.join(APP, 'index.html')))
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(abs)] || 'application/octet-stream' })
  fs.createReadStream(abs).pipe(res)
})

server.on('upgrade', (req, sock, head) => {
  if (!req.url.startsWith('/vws')) return sock.destroy()
  const up = net.connect(API_PORT, API_HOST, () => {
    const headers = Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')
    up.write(`${req.method} /ws HTTP/1.1\r\n${headers}\r\n\r\n`)
    if (head?.length) up.write(head)
    sock.pipe(up); up.pipe(sock)
  })
  up.on('error', () => sock.destroy())
  sock.on('error', () => up.destroy())
})

server.listen(GW, HOST, () => {
  console.log(`demo  →  http://${HOST}:${GW}/v/login`)
  console.log(`api   →  ${API_HOST}:${API_PORT}   static → ${APP}`)
})
