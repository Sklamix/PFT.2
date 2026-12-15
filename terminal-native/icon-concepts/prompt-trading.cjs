/**
 * Prompt-family refinements: keeps the chosen 04 ">_" mark and adds one
 * trading cue to it, four ways. Same pipeline as build.cjs — SVG source,
 * contact sheet, PNG export through headless Chrome over CDP.
 *
 *   node terminal-native/icon-concepts/prompt-trading.cjs
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const WebSocket = require(path.join(__dirname, '..', '..', 'node_modules', 'ws'))

const OUT = __dirname
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const BG = '#0A0B0D'
const FG = '#EDEEF0'
const UP = '#2FB67A'

const backdrop = `<linearGradient id="bgD" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#111216"/>
      <stop offset="0.6" stop-color="#0A0B0D"/>
      <stop offset="1" stop-color="#0A0B0D"/>
    </linearGradient>`

const CHEVRON = `<path d="M190 182 L266 256 L190 330" fill="none" stroke="${FG}" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>`

/** The chosen direction, kept as the "current" card for comparison. */
const ORIGINAL = {
  slug: '04-prompt',
  name: 'Prompt',
  title: 'Current: chevron, cursor, live dot',
  palette: 'Current',
  blurb:
    'The mark you picked. Clean and quiet, but it reads as a plain terminal: nothing in it says market yet.',
  markup: `
      <rect width="512" height="512" fill="url(#bgD)"/>
      ${CHEVRON}
      <rect x="292" y="296" width="68" height="34" rx="14" fill="${FG}"/>
      <circle cx="356" cy="180" r="15" fill="${UP}"/>`,
}

const TAKES = {
  a: {
    slug: '04a-candle-cursor',
    name: 'Candle cursor',
    title: 'The cursor is the candle',
    palette: 'Graphite · White · Up',
    blurb:
      'The underscore becomes a green up candle: the chevron says terminal, the candle says market. Two elements, one idea.',
    markup: `
      <rect width="512" height="512" fill="url(#bgD)"/>
      ${CHEVRON}
      <line x1="326" y1="256" x2="326" y2="358" stroke="${UP}" stroke-width="8" stroke-linecap="round"/>
      <rect x="294" y="280" width="64" height="54" rx="15" fill="${UP}"/>`,
  },
  b: {
    slug: '04b-candle-dot',
    name: 'Candle dot',
    title: 'The live dot grows a wick',
    palette: 'Graphite · White · Up',
    blurb:
      'Closest to the original: the dot turns into a small green candle while chevron and cursor stay untouched.',
    markup: `
      <rect width="512" height="512" fill="url(#bgD)"/>
      ${CHEVRON}
      <rect x="292" y="296" width="68" height="34" rx="14" fill="${FG}"/>
      <line x1="356" y1="164" x2="356" y2="240" stroke="${UP}" stroke-width="8" stroke-linecap="round"/>
      <rect x="340" y="182" width="32" height="38" rx="10" fill="${UP}"/>`,
  },
  c: {
    slug: '04c-ticker-pair',
    name: 'Ticker pair',
    title: 'A ticker after the prompt',
    palette: 'Graphite · White · Up',
    blurb:
      'Two candles stand where the cursor was — one white, one green — like a quote line waiting for the next tick.',
    markup: `
      <rect width="512" height="512" fill="url(#bgD)"/>
      ${CHEVRON}
      <line x1="311" y1="238" x2="311" y2="328" stroke="${FG}" stroke-width="8" stroke-linecap="round"/>
      <rect x="296" y="256" width="30" height="54" rx="9" fill="${FG}"/>
      <line x1="355" y1="194" x2="355" y2="300" stroke="${UP}" stroke-width="8" stroke-linecap="round"/>
      <rect x="338" y="216" width="34" height="64" rx="10" fill="${UP}"/>`,
  },
}

const ids = Object.keys(TAKES)
const CARD_ORDER = ['current', ...ids]
const cardOf = (id) => (id === 'current' ? ORIGINAL : TAKES[id])
const labelOf = (id) => (id === 'current' ? '04' : `04${id.toUpperCase()}`)

function layerSvg(markup) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>${backdrop}</defs>${markup}
</svg>`
}

function viewportSvg(markup) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>${backdrop}</defs>
  <g transform="translate(256 256) scale(1.5) translate(-256 -256)">${markup}
  </g>
</svg>`
}

const fontFaces = `
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_regular.ttf');font-weight:400}
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_medium.ttf');font-weight:500}
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_semibold.ttf');font-weight:600}
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_bold.ttf');font-weight:700}`

const cards = CARD_ORDER
  .map((id) => {
    const a = cardOf(id)
    const svg = viewportSvg(a.markup)
    return `
    <article class="card">
      <div class="stage"><div class="icon sq lg">${svg}</div></div>
      <div class="meta">
        <div class="eyebrow">${labelOf(id)} — ${a.name.toUpperCase()}</div>
        <h2>${a.title}</h2>
        <p>${a.blurb}</p>
        <div class="masks">
          <div class="icon circle sm">${svg}</div>
          <div class="icon sq sm">${svg}</div>
          <div class="icon circle xs">${svg}</div>
          <span class="tags">${a.palette}</span>
        </div>
      </div>
    </article>`
  })
  .join('\n')

const strip = CARD_ORDER
  .map((id) => {
    const a = cardOf(id)
    return `<div class="strip-item"><div class="icon circle xs">${viewportSvg(a.markup)}</div><span>${labelOf(id)} ${a.name}</span></div>`
  })
  .join('\n')

const sheetHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>PFT Terminal — prompt, made trading</title>
<style>
${fontFaces}
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0}
body{background:#050607;color:${FG};font-family:'Inter',sans-serif;-webkit-font-smoothing:antialiased;padding:40px 48px 34px}
.head{margin-bottom:20px}
.eyebrow{font-size:10px;font-weight:600;letter-spacing:.18em;color:#8E929B;text-transform:uppercase}
h1{margin:10px 0 8px;font-size:34px;font-weight:600;letter-spacing:-.025em;line-height:1.1}
.sub{margin:0;font-size:13.5px;line-height:1.55;color:#8E929B;max-width:680px}
.ref{display:flex;align-items:center;gap:16px;padding:14px 20px;background:#0C0D10;border:1px solid rgba(255,255,255,.07);border-radius:20px;margin-bottom:18px}
.ref .icon{width:56px;height:56px}
.ref b{display:block;font-size:13px;font-weight:600;color:${FG}}
.ref span{display:block;margin-top:2px;font-size:11.5px;color:#8E929B}
.ref .pill{margin-left:auto;font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#5A5E67;border:1px solid rgba(255,255,255,.08);border-radius:999px;padding:6px 12px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.card{display:flex;gap:26px;padding:24px;background:#0C0D10;border:1px solid rgba(255,255,255,.07);border-radius:24px}
.stage{flex:none}
.icon{overflow:hidden;line-height:0;flex:none}
.icon svg{display:block;width:100%;height:100%}
.circle{border-radius:50%}
.sq{border-radius:23%}
.lg{width:196px;height:196px}
.sm{width:62px;height:62px}
.xs{width:44px;height:44px}
.meta{min-width:0;display:flex;flex-direction:column;padding-top:4px}
h2{margin:8px 0 6px;font-size:20px;font-weight:600;letter-spacing:-.015em}
p{margin:0;font-size:13px;line-height:1.55;color:#8E929B}
.masks{display:flex;align-items:center;gap:12px;margin-top:auto;padding-top:16px}
.tags{margin-left:auto;font-size:10px;font-weight:500;letter-spacing:.08em;color:#5A5E67;text-transform:uppercase;white-space:nowrap}
.strip{display:flex;align-items:center;gap:26px;margin-top:20px;padding:14px 24px;background:#0C0D10;border:1px solid rgba(255,255,255,.07);border-radius:20px}
.strip-item{display:flex;align-items:center;gap:10px;font-size:11.5px;color:#8E929B;white-space:nowrap}
.strip-note{margin-left:auto;font-size:10.5px;color:#5A5E67;white-space:nowrap}
</style>
</head>
<body>
<header class="head">
  <div class="eyebrow">PFT Terminal · prompt refinements</div>
  <h1>Prompt, made trading</h1>
  <p class="sub">The chosen mark stays: a terminal chevron, a cursor and one green cue. Each take swaps a single element for a market one — candles instead of a plain cursor or dot — rather than adding decoration.</p>
</header>
<main class="grid">
${cards}
</main>
<footer class="strip">
  ${strip}
  <span class="strip-note">44 px · launcher scale</span>
</footer>
</body>
</html>
`

const renderHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>render</title>
<style>
${fontFaces}
html,body{margin:0;padding:0;background:${BG}}
svg{display:block;width:512px;height:512px}
</style>
</head>
<body>
<script>
const ICONS = ${JSON.stringify(Object.fromEntries(ids.map((id) => [id, viewportSvg(TAKES[id].markup)])))};
const v = new URLSearchParams(location.search).get('v') || 'a';
document.body.innerHTML = ICONS[v] || '';
</script>
</body>
</html>
`

fs.writeFileSync(path.join(OUT, 'prompt-trading.html'), sheetHtml)
fs.writeFileSync(path.join(OUT, 'render-prompt.html'), renderHtml)
for (const id of ids) {
  const a = TAKES[id]
  fs.writeFileSync(path.join(OUT, `${a.slug}.svg`), viewportSvg(a.markup))
  fs.writeFileSync(path.join(OUT, `${a.slug}.layer.svg`), layerSvg(a.markup))
}
console.log('wrote svg + html sources')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pft-icons-'))
const PORT = 9337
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
    '--window-size=1280,900',
    'about:blank',
  ],
  { stdio: 'ignore' },
)

const fileUrl = (name, query = '') => 'file:///' + path.join(OUT, name).replace(/\\/g, '/') + query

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

  async function shoot({ url, width, height, out, fitHeight = false }) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await send('Page.navigate', { url })
    await sleep(900)
    await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true })
    await sleep(350)
    if (fitHeight) {
      const measured = await send('Runtime.evaluate', {
        expression: 'Math.ceil(document.body.getBoundingClientRect().height)',
        returnByValue: true,
      })
      const h = measured.result && measured.result.result && measured.result.result.value
      if (typeof h === 'number' && h > 0) {
        height = h
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
        await sleep(250)
      }
    }
    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 0, width, height, scale: 1 },
      captureBeyondViewport: false,
    })
    if (!shot.result || !shot.result.data) throw new Error('screenshot failed: ' + JSON.stringify(shot).slice(0, 200))
    fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
    console.log('rendered', path.basename(out), `${width}x${height}`)
  }

  await shoot({
    url: fileUrl('prompt-trading.html'),
    width: 1280,
    height: 900,
    out: path.join(OUT, 'prompt-trading.png'),
    fitHeight: true,
  })
  for (const id of ids) {
    await shoot({
      url: fileUrl('render-prompt.html', `?v=${id}`),
      width: 512,
      height: 512,
      out: path.join(OUT, `${TAKES[id].slug}.png`),
    })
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
    await sleep(400)
    try {
      chrome.kill()
    } catch {}
    try {
      fs.rmSync(profile, { recursive: true, force: true })
    } catch {}
  })
