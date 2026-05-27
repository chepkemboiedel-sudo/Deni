// Generates pwa-192x192.png, pwa-512x512.png, apple-touch-icon.png
// Uses only Node.js built-ins (zlib + fs). No extra deps.
import { createDeflate } from 'zlib'
import { writeFileSync } from 'fs'
import { pipeline } from 'stream/promises'
import { Writable, Readable } from 'stream'

function crc32(buf) {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c
  }
  let crc = 0xffffffff
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function u32be(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n, 0)
  return b
}

function chunk(type, data) {
  const t = Buffer.from(type, 'ascii')
  const len = u32be(data.length)
  const crcBuf = Buffer.concat([t, data])
  return Buffer.concat([len, t, data, u32be(crc32(crcBuf))])
}

async function makePNG(size) {
  // Palette: paper bg #f7f4ef, green accent #2d7a3a, ink #1a1a1a
  const BG   = [247, 244, 239]  // paper
  const GRN  = [ 45, 122,  58]  // green
  const INK  = [ 26,  26,  26]  // ink

  // Draw a simple icon: green circle on paper bg, white "D" shape
  const pixels = []
  const cx = size / 2, cy = size / 2, r = size * 0.42
  const strokeW = size * 0.07

  for (let y = 0; y < size; y++) {
    pixels.push(0) // filter byte
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cy
      const dist = Math.sqrt(dx * dx + dy * dy)

      // Green circle
      if (dist <= r) {
        // "D" glyph — vertical bar on left, curved right side
        const nx = x / size, ny = y / size  // 0..1
        const inBar = nx >= 0.28 && nx <= 0.40 && ny >= 0.28 && ny <= 0.72
        // Curved right: right half of an ellipse centred at (0.34, 0.50)
        const ex = nx - 0.34, ey = ny - 0.50
        const onCurveOuter = (ex * ex) / (0.27 * 0.27) + (ey * ey) / (0.23 * 0.23) <= 1 && nx >= 0.34
        const onCurveInner = (ex * ex) / (0.18 * 0.18) + (ey * ey) / (0.14 * 0.14) <= 1 && nx >= 0.36
        const inD = inBar || (onCurveOuter && !onCurveInner)
        pixels.push(...(inD ? [255, 255, 255] : GRN))
      } else if (dist <= r + strokeW) {
        pixels.push(...INK)
      } else {
        pixels.push(...BG)
      }
    }
  }

  const rawData = Buffer.from(pixels)

  // Deflate
  const compressed = await new Promise((res, rej) => {
    const chunks = []
    const deflate = createDeflate({ level: 6 })
    deflate.on('data', c => chunks.push(c))
    deflate.on('end', () => res(Buffer.concat(chunks)))
    deflate.on('error', rej)
    deflate.end(rawData)
  })

  const sig    = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr   = chunk('IHDR', Buffer.concat([u32be(size), u32be(size), Buffer.from([8, 2, 0, 0, 0])]))
  const idat   = chunk('IDAT', compressed)
  const iend   = chunk('IEND', Buffer.alloc(0))

  return Buffer.concat([sig, ihdr, idat, iend])
}

for (const size of [192, 512]) {
  const png = await makePNG(size)
  writeFileSync(`public/pwa-${size}x${size}.png`, png)
  console.log(`wrote public/pwa-${size}x${size}.png`)
}

const apple = await makePNG(180)
writeFileSync('public/apple-touch-icon.png', apple)
console.log('wrote public/apple-touch-icon.png')
