/**
 * Builds the launcher-icon concepts for PFT Terminal.
 *
 * Source of truth for the four artworks lives here; the script writes
 * standalone SVG files, a contact sheet (preview.html) and renders PNGs
 * (512x512 each + preview.png) with headless Chrome over CDP.
 *
 * Artwork is drawn on a 512x512 "108 dp adaptive layer" canvas with every
 * glyph inside the 66 dp safe circle (r <= 156 around the centre). For
 * export the central 72 dp viewport is scaled up 1.5x, which is what a
 * launcher actually shows, so the PNGs are launcher-ready squares.
 *
 *   node terminal-native/icon-concepts/build.cjs
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')
const WebSocket = require(path.join(__dirname, '..', '..', 'node_modules', 'ws'))

const OUT = __dirname
const FONT_DIR = path.join(__dirname, '..', 'app', 'src', 'main', 'res', 'font')
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

// Palette, straight from ui/theme/Theme.kt (PftColors).
const BG = '#0A0B0D'
const WHITE = '#E9EAEC'
const FG = '#EDEEF0'
const UP = '#2FB67A'

const backdrops = {
  1: `<linearGradient id="bgA" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#111216"/>
      <stop offset="0.55" stop-color="#0A0B0D"/>
      <stop offset="1" stop-color="#0A0B0D"/>
    </linearGradient>`,
  2: `<linearGradient id="bgB" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#101114"/>
      <stop offset="0.6" stop-color="#0A0B0D"/>
      <stop offset="1" stop-color="#0A0B0D"/>
    </linearGradient>`,
  3: `<linearGradient id="bgC" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#101114"/>
      <stop offset="0.6" stop-color="#0A0B0D"/>
      <stop offset="1" stop-color="#0A0B0D"/>
    </linearGradient>
    <linearGradient id="glassC" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#282B33"/>
      <stop offset="0.5" stop-color="#1A1C21"/>
      <stop offset="1" stop-color="#14161A"/>
    </linearGradient>
    <linearGradient id="rimC" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.38"/>
      <stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.20"/>
    </linearGradient>`,
  4: `<linearGradient id="bgD" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#111216"/>
      <stop offset="0.6" stop-color="#0A0B0D"/>
      <stop offset="1" stop-color="#0A0B0D"/>
    </linearGradient>`,
}

/** Each entry: layer artwork on the 512 canvas (safe circle r <= 156). */
const ART = {
  1: {
    slug: '01-monogram',
    name: 'Monogram',
    title: 'The P mark',
    palette: 'Graphite · White',
    blurb:
      'The white tile and graphite P from the sign-in screen. The safe read: it matches the first thing a trader sees when the app opens.',
    markup: `
      <rect width="512" height="512" fill="url(#bgA)"/>
      <rect x="148" y="148" width="216" height="216" rx="64" fill="${WHITE}"/>
      <text x="253" y="311" text-anchor="middle" font-family="Inter" font-weight="700" font-size="148" fill="${BG}">P</text>`,
  },
  2: {
    slug: '02-candle-p',
    name: 'Candle P',
    title: 'Price built into the letter',
    palette: 'Graphite · White · Up',
    blurb:
      'The letter made of a candle body and wick; its counter holds one green up candle. Chart-native without drawing a literal chart.',
    markup: `
      <rect width="512" height="512" fill="url(#bgB)"/>
      <g transform="translate(256 256) scale(0.92) translate(-256 -256)">
        <line x1="176" y1="104" x2="176" y2="404" stroke="${FG}" stroke-width="8" stroke-linecap="round"/>
        <rect x="154" y="136" width="44" height="240" rx="22" fill="${FG}"/>
        <rect x="193" y="153" width="162" height="110" rx="52" fill="none" stroke="${FG}" stroke-width="34"/>
        <line x1="274" y1="174" x2="274" y2="242" stroke="${UP}" stroke-width="8" stroke-linecap="round"/>
        <rect x="252" y="184" width="44" height="50" rx="9" fill="${UP}"/>
      </g>`,
  },
  3: {
    slug: '03-glass-pill',
    name: 'Glass pill',
    title: 'The floating bar, reduced',
    palette: 'Graphite · White · Up',
    blurb:
      'The Liquid Glass tab bar with one price line closing on a green dot. Ties the icon to the chart tab and the app’s signature surface.',
    markup: `
      <rect width="512" height="512" fill="url(#bgC)"/>
      <rect x="126" y="196" width="260" height="120" rx="60" fill="url(#glassC)" stroke="url(#rimC)" stroke-width="3"/>
      <polyline points="166,282 206,264 238,274 280,238 310,248 338,226" fill="none" stroke="${FG}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="338" cy="226" r="14" fill="${UP}" stroke="#16181C" stroke-width="5"/>`,
  },
  4: {
    slug: '04-prompt',
    name: 'Prompt',
    title: 'Chevron, cursor, live dot',
    palette: 'Graphite · White · Up',
    blurb:
      'A terminal chevron and cursor with one green live dot. The most literal reading of “terminal”, still flat and quiet.',
    markup: `
      <rect width="512" height="512" fill="url(#bgD)"/>
      <path d="M190 182 L266 256 L190 330" fill="none" stroke="${FG}" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="292" y="296" width="68" height="34" rx="14" fill="${FG}"/>
      <circle cx="356" cy="180" r="15" fill="${UP}"/>`,
  },
}

const ids = Object.keys(ART)

/** Full 108 dp layer (for adaptive icon foreground/background work). */
function layerSvg(id) {
  const a = ART[id]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>${backdrops[id]}</defs>${a.markup}
</svg>`
}

/** Launcher-ready square: central 72 dp viewport scaled 1.5x. */
function viewportSvg(id) {
  const a = ART[id]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>${backdrops[id]}</defs>
  <g transform="translate(256 256) scale(1.5) translate(-256 -256)">${a.markup}
  </g>
</svg>`
}

// ---------------------------------------------------------------- preview.html

const fontFaces = `
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_regular.ttf');font-weight:400}
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_medium.ttf');font-weight:500}
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_semibold.ttf');font-weight:600}
@font-face{font-family:'Inter';src:url('../app/src/main/res/font/inter_bold.ttf');font-weight:700}`

const cards = ids
  .map((id) => {
    const a = ART[id]
    const svg = viewportSvg(id)
    return `
    <article class="card">
      <div class="stage"><div class="icon sq lg">${svg}</div></div>
      <div class="meta">
        <div class="eyebrow">${id.padStart(2, '0')} — ${a.name.toUpperCase()}</div>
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

const strip = ids
  .map((id) => {
    const a = ART[id]
    return `<div class="strip-item"><div class="icon circle xs">${viewportSvg(id)}</div><span>${a.name}</span></div>`
  })
  .join('\n')

const previewHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>PFT Terminal — icon concepts</title>
<style>
${fontFaces}
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0}
body{background:#050607;color:${FG};font-family:'Inter',sans-serif;-webkit-font-smoothing:antialiased;padding:40px 48px 34px}
.head{display:flex;align-items:flex-end;justify-content:space-between;gap:32px;margin-bottom:26px}
.eyebrow{font-size:10px;font-weight:600;letter-spacing:.18em;color:#8E929B;text-transform:uppercase}
h1{margin:10px 0 8px;font-size:34px;font-weight:600;letter-spacing:-.025em;line-height:1.1}
.sub{margin:0;font-size:13.5px;line-height:1.55;color:#8E929B;max-width:640px}
.head .mark{flex:none;text-align:right;font-size:10.5px;line-height:1.7;color:#5A5E67}
.head .mark b{display:block;color:#8E929B;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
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
.strip{display:flex;align-items:center;gap:30px;margin-top:20px;padding:14px 24px;background:#0C0D10;border:1px solid rgba(255,255,255,.07);border-radius:20px}
.strip-item{display:flex;align-items:center;gap:10px;font-size:11.5px;color:#8E929B}
.strip-note{margin-left:auto;font-size:10.5px;color:#5A5E67}
</style>
</head>
<body>
<header class="head">
  <div>
    <div class="eyebrow">PFT Terminal · launcher icon</div>
    <h1>Four ways to read as a terminal</h1>
    <p class="sub">Graphite base, white as the only accent, colour only where it carries meaning. Every glyph sits inside the 66 dp adaptive safe circle; previews are masked the way a launcher crops them.</p>
  </div>
  <div class="mark"><b>Palette</b>#0A0B0D graphite<br>#E9EAEC white<br>#2FB67A up</div>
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

// ---------------------------------------------------------------- render.html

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
const ICONS = ${JSON.stringify(Object.fromEntries(ids.map((id) => [id, viewportSvg(id)])))};
const v = new URLSearchParams(location.search).get('v') || '1';
document.body.innerHTML = ICONS[v] || '';
</script>
</body>
</html>
`

// ---------------------------------------------------------------- write files

fs.writeFileSync(path.join(OUT, 'preview.html'), previewHtml)
fs.writeFileSync(path.join(OUT, 'render.html'), renderHtml)
for (const id of ids) {
  const a = ART[id]
  fs.writeFileSync(path.join(OUT, `${a.slug}.svg`), viewportSvg(id))
  fs.writeFileSync(path.join(OUT, `${a.slug}.layer.svg`), layerSvg(id))
}
console.log('wrote svg + html sources')

// ---------------------------------------------------------------- render PNGs

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pft-icons-'))
const PORT = 9336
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
    '--window-size=1280,780',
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

  await shoot({ url: fileUrl('preview.html'), width: 1280, height: 780, out: path.join(OUT, 'preview.png'), fitHeight: true })
  for (const id of ids) {
    await shoot({
      url: fileUrl('render.html', `?v=${id}`),
      width: 512,
      height: 512,
      out: path.join(OUT, `${ART[id].slug}.png`),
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
