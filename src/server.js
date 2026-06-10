const express = require('express')
const http = require('http')
const path = require('path')
const fs = require('fs')
const { WebSocketServer } = require('ws')
const qrcode = require('qrcode-terminal')
const { getLocalIP } = require('./network')

function getPageCount(filePath) {
  const buf = fs.readFileSync(filePath, 'latin1')
  const m = buf.match(/\/Type\s*\/Pages[^>]*\/Count\s+(\d+)/)
    || buf.match(/\/Count\s+(\d+)[^>]*\/Type\s*\/Pages/)
  if (m) return parseInt(m[1])
  // fallback for compressed cross-ref PDFs
  const pages = buf.match(/\/Type\s*\/Page(?!s)/g)
  return pages ? pages.length : 1
}

async function startServer({ filePath, port }) {
  const total = getPageCount(filePath)

  const state = {
    current: 1,
    total,
    startedAt: Date.now(),
  }

  const app = express()
  const server = http.createServer(app)
  const wss = new WebSocketServer({ server })

  app.use('/pdfjs', express.static(
    path.join(__dirname, '../node_modules/pdfjs-dist/build')
  ))

  const pub = path.join(__dirname, '../public')
  app.use(express.static(pub))

  app.get('/deck', (req, res) => res.sendFile(path.join(pub, 'deck.html')))
  app.get('/control', (req, res) => res.sendFile(path.join(pub, 'control.html')))
  app.get('/view', (req, res) => res.sendFile(path.join(pub, 'view.html')))

  app.get('/pdf', (req, res) => {
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Access-Control-Allow-Origin', '*')
    fs.createReadStream(filePath).pipe(res)
  })

  app.get('/', (req, res) => res.redirect('/deck'))

  function broadcast(msg) {
    const data = JSON.stringify(msg)
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(data)
    }
  }

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({
      type: 'state',
      current: state.current,
      total: state.total,
      startedAt: state.startedAt,
    }))

    ws.on('message', (raw) => {
      let msg
      try { msg = JSON.parse(raw) } catch { return }

      if (msg.type === 'next') {
        state.current = Math.min(state.current + 1, state.total)
        broadcast({ type: 'slide', current: state.current, total: state.total })
      } else if (msg.type === 'prev') {
        state.current = Math.max(state.current - 1, 1)
        broadcast({ type: 'slide', current: state.current, total: state.total })
      } else if (msg.type === 'goto') {
        const n = parseInt(msg.slide)
        if (n >= 1 && n <= state.total) {
          state.current = n
          broadcast({ type: 'slide', current: state.current, total: state.total })
        }
      }
    })
  })

  server.listen(port, '0.0.0.0', () => {
    const ip = getLocalIP()
    const base = `http://${ip}:${port}`
    const filename = path.basename(filePath)

    console.log('')
    console.log(`  deck  ·  ${filename}  ·  ${total} slides`)
    console.log('')
    console.log(`  presentation  →  ${base}/deck`)
    console.log(`  speaker view  →  ${base}/view`)
    console.log('')
    console.log('  scan to control:')
    console.log('')
    qrcode.generate(`${base}/control`, { small: true }, (qr) => {
      qr.split('\n').forEach(line => console.log(`  ${line}`))
      console.log(`  ${base}/control`)
      console.log('')
      console.log('  ctrl+c to stop')
      console.log('')
    })
  })
}

module.exports = { startServer }
