/**
 * Renders the legacy (API 24-25) launcher PNGs for the chosen 04C mark into
 * app/src/main/res/mipmap-{mdpi..xxxhdpi}. Adaptive icons on API 26+ use the
 * vector layers in res/drawable and res/mipmap-anydpi-v26 instead.
 *
 * Source artwork: 04c-ticker-pair.svg (launcher-ready square, 512x512).
 *
 *   node terminal-native/icon-concepts/make-android-icons.cjs
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const WebSocket = require(path.join(__dirname, '..', '..', 'node_modules', 'ws'))

const CONCEPTS = __dirname
const RES = path.join(__dirname, '..', 'app', 'src', 'main', 'res')
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const SVG = fs.readFileSync(path.join(CONCEPTS, '04c-ticker-pair.svg'), 'utf8')

const DENSITIES = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
]

// shape -> [file name, border radius]
const SHAPES = [
  ['ic_launcher', '22%'],
  ['ic_launcher_round', '50%'],
]

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pft-android-icons-'))
const htmlPath = path.join(tmp, 'render.html')
const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:transparent}
.icon{overflow:hidden}
.icon svg{display:block;width:100%;height:100%}
</style></head><body><div class="icon" id="icon">${SVG}</div></body></html>`
fs.writeFileSync(htmlPath, html)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PORT = 9338
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pft-chrome-'))
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--allow-file-access-from-files',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)

const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/')

async function main() {
  let target
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      target = list.find((t) => t.type === 'page')
      if (target) break
    } catch {}
    await sleep(250)
  }
  if (!target) throw new Error('chrome did not start')

  const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false })
  await new Promise((res, rej) => {
    ws.once('open', res)
    ws.once('error', rej)
  })
  let seq = 0
  const pending = new Map()
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString())
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg)
      pending.delete(msg.id)
    }
  })
  const send = (method, params = {}) =>
    new Promise((res) => {
      const n = ++seq
      pending.set(n, res)
      ws.send(JSON.stringify({ id: n, method, params }))
    })

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
  await send('Page.navigate', { url: fileUrl })
  await sleep(800)

  for (const [density, size] of DENSITIES) {
    const dir = path.join(RES, `mipmap-${density}`)
    fs.mkdirSync(dir, { recursive: true })
    await send('Emulation.setDeviceMetricsOverride', { width: size, height: size, deviceScaleFactor: 1, mobile: false })
    for (const [name, radius] of SHAPES) {
      await send('Runtime.evaluate', {
        expression: `(() => {
          const el = document.getElementById('icon');
          el.style.width = '${size}px';
          el.style.height = '${size}px';
          el.style.borderRadius = '${radius}';
        })()`,
      })
      await sleep(120)
      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width: size, height: size, scale: 1 },
        captureBeyondViewport: false,
      })
      if (!shot.result || !shot.result.data) throw new Error('screenshot failed for ' + name)
      fs.writeFileSync(path.join(dir, `${name}.png`), Buffer.from(shot.result.data, 'base64'))
      console.log(`rendered mipmap-${density}/${name}.png (${size}px)`)
    }
  }

  await send('Browser.close')
  ws.close()
}

main()
  .catch((err) => {
    console.error('ERR', err.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await sleep(300)
    try {
      chrome.kill()
    } catch {}
    for (const p of [profile, tmp]) {
      try {
        fs.rmSync(p, { recursive: true, force: true })
      } catch {}
    }
  })
