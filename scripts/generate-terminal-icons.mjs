/**
 * One-off, idempotent PWA icon generation from public/icon.svg.
 * Not wired into postinstall: run it only when the source logo changes.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = process.cwd()
const outDir = path.join(root, 'public/icons')
const source = readFileSync(path.join(root, 'public/icon.svg'), 'utf8')

// The source SVG adapts to the OS colour scheme. The PWA icon must always be
// the dark theme with a bright mark so it stays legible on a dark home screen.
const themed = source.replace(
  /<style>[\s\S]*?<\/style>/,
  '<style>.background{fill:#070b16}.foreground{fill:#55d6e8}</style>',
)

mkdirSync(outDir, { recursive: true })

const render = (size) =>
  sharp(Buffer.from(themed))
    .resize(size, size, { fit: 'contain', background: '#070b16' })
    .png()
    .toFile(path.join(outDir, `terminal-${size}.png`))

await render(192)
await render(512)

// Maskable: the mark occupies 80% of the canvas, centred, on the same dark
// background, so Android's circular crop never cuts off the logo.
const mark = await sharp(Buffer.from(themed))
  .resize(410, 410, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer()

await sharp({ create: { width: 512, height: 512, channels: 4, background: '#070b16' } })
  .composite([{ input: mark, left: 51, top: 51 }])
  .png()
  .toFile(path.join(outDir, 'terminal-maskable-512.png'))

console.log('Wrote public/icons/terminal-192.png, terminal-512.png, terminal-maskable-512.png')
