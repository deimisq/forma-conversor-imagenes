import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import sharp from 'sharp'
import { decodeInWorker, decodeJxlInput } from './jxl-input.ts'

const unzip = promisify(gunzip)
// Bounded decoding for common Windows BI_RGB BMPs. Indexed/RLE/bitfield
// variants are rejected explicitly rather than silently changing their colours.
export async function decodeBmp(data: Buffer): Promise<Buffer> {
  if (data.length < 54 || data.toString('ascii', 0, 2) !== 'BM' || data.readUInt32LE(14) < 40) throw new Error('Unsupported BMP header / Cabecera BMP no compatible')
  const offset = data.readUInt32LE(10), width = data.readInt32LE(18), signedHeight = data.readInt32LE(22)
  const height = Math.abs(signedHeight), bits = data.readUInt16LE(28)
  if (width < 1 || height < 1 || width * height > 40000000 || ![24, 32].includes(bits) || data.readUInt16LE(26) !== 1 || data.readUInt32LE(30) !== 0) throw new Error('BMP requires 24/32-bit uncompressed RGB, maximum 40 MP / BMP requiere RGB sin compresión de 24/32 bits, máximo 40 MP')
  const stride = Math.ceil(width * bits / 32) * 4
  if (offset < 14 + data.readUInt32LE(14) || offset + stride * height > data.length) throw new Error('Truncated BMP / BMP incompleto')
  const channels = (bits / 8) as 3 | 4
  // Rows are 4-byte padded; strip padding only when present, yielding so a 1-pixel-wide BMP cannot freeze the UI.
  let raw = data.subarray(offset, offset + stride * height)
  if (stride !== width * channels) {
    raw = Buffer.allocUnsafe(width * channels * height)
    for (let y = 0; y < height; y++) {
      data.copy(raw, y * width * channels, offset + y * stride, offset + y * stride + width * channels)
      if (y % 65536 === 65535) await new Promise(resolve => setImmediate(resolve))
    }
  }
  // Native libvips does the BGR(A) -> RGB swap and vertical flip instead of a per-pixel JS loop.
  let bgr = sharp(raw, { raw: { width, height, channels } })
  if (channels === 4) bgr = sharp(await bgr.removeAlpha().raw().toBuffer(), { raw: { width, height, channels: 3 } })
  bgr = bgr.recomb([[0, 0, 1], [0, 1, 0], [1, 0, 0]])
  return (signedHeight > 0 ? bgr.flip() : bgr).png().toBuffer()
}
export async function imageInput(input: string): Promise<string | Buffer> {
  const extension = path.extname(input).toLowerCase()
  if (extension === '.jxl') return decodeJxlInput(input)
  // Decoded off the main thread; only the primary image is used and libheif applies rotation/mirroring itself.
  if (extension === '.heic' || extension === '.heif') return decodeInWorker('heic-worker', input, 60000, 'HEIC decoding timed out / La decodificación HEIC agotó el tiempo', 'HEIC decoding failed / Falló la decodificación HEIC')
  if (!['.bmp', '.svgz'].includes(extension) && !input.toLowerCase().endsWith('.svg.gz')) return input
  if ((await fs.stat(input)).size > 160 * 1024 * 1024) throw new Error('Input exceeds 160 MB / Entrada supera 160 MB')
  const data = await fs.readFile(input)
  if (extension !== '.bmp') return unzip(data, { maxOutputLength: 16 * 1024 * 1024 })
  return decodeBmp(data)
}
