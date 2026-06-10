#!/usr/bin/env node

const path = require('path')
const fs = require('fs')
const { startServer } = require('../src/server')
const { version } = require('../package.json')

const args = process.argv.slice(2)

if (args.includes('--version') || args.includes('-v')) {
  console.log(`deck ${version}`)
  process.exit(0)
}

if (!args.length || args.includes('--help') || args.includes('-h') || args.includes('help')) {
  console.log('')
  console.log(`  deck ${version}`)
  console.log('  Local presentation remote — no internet required')
  console.log('')
  console.log('  usage:')
  console.log('    deck <file.pdf>')
  console.log('    deck <file.pdf> --port 4321')
  console.log('')
  console.log('  options:')
  console.log('    --port, -p    Port to listen on (default: 4321)')
  console.log('    --version, -v Show version')
  console.log('    --help, -h    Show this help')
  console.log('')
  console.log('  routes (open in browser after starting):')
  console.log('    /deck         Presentation view — connect to projector')
  console.log('    /control      Controller — open on phone or iPad')
  console.log('    /view         Speaker view — slide + next slide + timer')
  console.log('')
  process.exit(args.length ? 0 : 1)
}

const fileArg = args.find(a => !a.startsWith('-'))
const portEq = args.find(a => a.startsWith('--port=') || a.startsWith('-p='))
const portIdx = args.findIndex(a => a === '--port' || a === '-p')
const port = portEq
  ? parseInt(portEq.split('=')[1])
  : portIdx !== -1
    ? parseInt(args[portIdx + 1])
    : 4321

if (!fileArg) {
  console.error('  error: no file specified')
  console.error('  usage: deck <file.pdf>')
  process.exit(1)
}

const filePath = path.resolve(process.cwd(), fileArg)

if (!fs.existsSync(filePath)) {
  console.error(`  error: file not found — ${filePath}`)
  process.exit(1)
}

if (!filePath.toLowerCase().endsWith('.pdf')) {
  console.error('  error: only PDF files are supported')
  process.exit(1)
}

startServer({ filePath, port }).catch(err => {
  console.error(`  error: ${err.message}`)
  process.exit(1)
})
