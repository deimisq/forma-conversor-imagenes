import fs from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import PDFDocument from 'pdfkit'
import { PDFDocument as PdfLib } from 'pdf-lib'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import { writeNamedOutput } from './conversion.ts'
import { imageInput } from './image-input.ts'
import { encodeJxl } from './jpeg-xl.ts'
import { decodeHeic } from './heic.ts'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)

export type DocumentRequest = { mode: 'pdf' | 'pages' | 'ico' | 'jxl' | 'heic' | 'tiff' | 'animation' | 'merge' | 'split' | 'optimize'; ranges?: string; files: string[]; outputDir: string; paper: 'A4' | 'LETTER' | 'image'; margin: number; dpi: number; first: number; last: number; lossless?: boolean; quality?: number; separate?: boolean; orientation?: 'portrait' | 'landscape' | 'auto'; password?: string; pageFormat?: 'png' | 'jpeg' }
export function validateDocumentRequest(value: unknown): DocumentRequest {
  const r = value as DocumentRequest
  if (!r || !['pdf', 'pages', 'ico', 'jxl', 'heic', 'tiff', 'animation', 'merge', 'split', 'optimize'].includes(r.mode) || !Array.isArray(r.files) || !r.files.length || r.files.length > 500 || !r.files.every(f => typeof f === 'string' && path.isAbsolute(f) && !f.includes('\0')) || typeof r.outputDir !== 'string' || !path.isAbsolute(r.outputDir) || r.outputDir.includes('\0')) throw new Error('Invalid document paths / Rutas de documento inválidas')
  if (!['A4', 'LETTER', 'image'].includes(r.paper) || !Number.isInteger(r.margin) || r.margin < 0 || r.margin > 100 || !Number.isInteger(r.dpi) || r.dpi < 72 || r.dpi > 600 || !Number.isInteger(r.first) || !Number.isInteger(r.last) || r.first < 1 || r.last < r.first || r.last > 1000) throw new Error('Invalid page options / Opciones de página inválidas')
  if (['merge', 'split', 'optimize'].includes(r.mode) && !r.files.every(f => path.extname(f).toLowerCase() === '.pdf') || r.mode === 'merge' && r.files.length < 2) throw new Error('Select PDF files (two or more to merge) / Selecciona PDFs (dos o más para unir)')
  if (r.ranges !== undefined && (typeof r.ranges !== 'string' || r.ranges.length > 1000)) throw new Error('Invalid page ranges / Rangos de páginas inválidos')
  if ((r.mode === 'pages' || r.mode === 'split') && (r.files.length !== 1 || path.extname(r.files[0]).toLowerCase() !== '.pdf')) throw new Error('Select one PDF / Selecciona un PDF')
  if (r.lossless !== undefined && typeof r.lossless !== 'boolean' || r.quality !== undefined && (!Number.isInteger(r.quality) || r.quality < 1 || r.quality > 100)) throw new Error('Invalid JPEG XL options / Opciones JPEG XL inválidas')
  if (r.separate !== undefined && typeof r.separate !== 'boolean' || r.orientation !== undefined && !['portrait', 'landscape', 'auto'].includes(r.orientation)) throw new Error('Invalid PDF options / Opciones de PDF inválidas')
  if (r.password !== undefined && (typeof r.password !== 'string' || r.password.length > 1024) || r.pageFormat !== undefined && !['png', 'jpeg'].includes(r.pageFormat)) throw new Error('Invalid PDF options / Opciones de PDF inválidas')
  return { ...r, files: [...r.files] }
}

// "1-3,5,8-10" -> [[1,3],[5,5],[8,10]]; empty text means every page as its own range.
export function parsePageRanges(text: string, pageCount: number): [number, number][] {
  const parts = text.split(',').map(part => part.trim()).filter(Boolean)
  if (!parts.length) return Array.from({ length: pageCount }, (_, index) => [index + 1, index + 1])
  if (parts.length > 500) throw new Error('Invalid page ranges / Rangos de páginas inválidos')
  return parts.map(part => {
    const match = /^(\d{1,6})(?:\s*-\s*(\d{1,6}))?$/.exec(part)
    if (!match) throw new Error('Invalid page ranges / Rangos de páginas inválidos')
    const start = Number(match[1]), end = Number(match[2] ?? match[1])
    if (start < 1 || end < start) throw new Error('Invalid page ranges / Rangos de páginas inválidos')
    if (end > pageCount) throw new Error('Page range exceeds the document / El rango supera las páginas del documento')
    return [start, end]
  })
}
// pdf-lib cannot decrypt, so encrypted files get a clear error instead of a parser failure.
async function loadPdf(file: string) {
  if ((await fs.stat(file)).size > 100 * 1024 * 1024) throw new Error('PDF exceeds 100 MB / PDF supera 100 MB')
  const bytes = await fs.readFile(file)
  try { return { bytes, pdf: await PdfLib.load(bytes, { updateMetadata: false }) } } catch (error) {
    if (/encrypted/i.test(error instanceof Error ? error.message : '')) throw new Error('Encrypted PDFs are not supported here / Los PDF cifrados no se admiten aquí')
    throw error
  }
}

export type DocumentFailure = { file: string; message: string }
export async function convertDocuments(value: unknown, cancelled: () => boolean, progress: (done: number, total: number) => void, failures: DocumentFailure[] = [], onOutput?: (file: string) => void) {
  const r = validateDocumentRequest(value)
  await fs.mkdir(r.outputDir, { recursive: true })
  const outputs: string[] = []
  // Lets the parent roll back finished files if it has to terminate this worker.
  if (onOutput) outputs.push = (...files: string[]) => { files.forEach(onOutput); return Array.prototype.push.apply(outputs, files) }
  const check = () => { if (cancelled()) throw new Error('Cancelled / Cancelado') }
  // Multi-output modes keep finished files when one item fails; only cancellation rolls back.
  const attempt = async (file: string, work: () => Promise<void>) => {
    try { await work() } catch (error) {
      if (cancelled()) throw error
      failures.push({ file, message: error instanceof Error ? error.message : String(error) })
    }
  }
  try {
    if (r.mode === 'pdf' && r.separate) {
      for (const [index, input] of r.files.entries()) {
        check()
        await attempt(input, async () => { outputs.push(...await convertDocuments({ ...r, separate: false, files: [input] }, cancelled, () => {})) })
        progress(index + 1, r.files.length)
      }
    } else if (r.mode === 'pdf') {
      const doc = new PDFDocument({ autoFirstPage: false, compress: true })
      // Consume the stream while adding pages, avoiding a complete PDF buffer.
      const writing = writeNamedOutput(doc, r.outputDir, 'Forma.pdf')
      let writeError: unknown
      let embeddedBytes = 0
      void writing.catch(error => { writeError = error })
      try {
        for (const [index, input] of r.files.entries()) {
          check()
          if (writeError) throw writeError
          const image = await sharp(await imageInput(input), { limitInputPixels: 40000000 }).autoOrient().flatten({ background: '#ffffff' }).jpeg({ quality: 95 }).toBuffer({ resolveWithObject: true })
          embeddedBytes += image.data.length
          if (embeddedBytes > 128 * 1024 * 1024) throw new Error('PDF image data exceeds 128 MB / Las imágenes del PDF superan 128 MB')
          const dimensions = r.paper === 'image' ? [image.info.width * 72 / r.dpi + r.margin * 2, image.info.height * 72 / r.dpi + r.margin * 2] : r.paper === 'A4' ? [595.28, 841.89] : [612, 792]
          if (r.paper !== 'image' && (r.orientation === 'landscape' || r.orientation === 'auto' && image.info.width > image.info.height)) dimensions.reverse()
          doc.addPage({ size: dimensions, margin: 0 })
          doc.image(image.data, r.margin, r.margin, { fit: [dimensions[0] - 2 * r.margin, dimensions[1] - 2 * r.margin], align: 'center', valign: 'center' })
          progress(index + 1, r.files.length)
          await new Promise(resolve => setImmediate(resolve))
        }
        check(); doc.end()
        outputs.push(await writing)
      } catch (error) { doc.destroy(error as Error); await writing.catch(() => {}); throw error }
    } else if (r.mode === 'merge') {
      // All-or-nothing: a merged PDF silently missing a source file would be worse than an error.
      const merged = await PdfLib.create()
      for (const [index, input] of r.files.entries()) {
        check()
        const { pdf } = await loadPdf(input)
        for (const page of await merged.copyPages(pdf, pdf.getPageIndices())) merged.addPage(page)
        progress(index + 1, r.files.length)
        await new Promise(resolve => setImmediate(resolve))
      }
      check()
      outputs.push(await writeNamedOutput(Readable.from(Buffer.from(await merged.save({ useObjectStreams: true }))), r.outputDir, 'Forma-merged.pdf'))
    } else if (r.mode === 'split') {
      const { pdf } = await loadPdf(r.files[0])
      const ranges = parsePageRanges(r.ranges ?? '', pdf.getPageCount())
      const name = path.parse(r.files[0]).name
      for (const [index, [start, end]] of ranges.entries()) {
        check()
        await attempt(`${r.files[0]}#${start}-${end}`, async () => {
          const part = await PdfLib.create()
          for (const page of await part.copyPages(pdf, Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i))) part.addPage(page)
          const label = start === end ? String(start).padStart(3, '0') : `${start}-${end}`
          outputs.push(await writeNamedOutput(Readable.from(Buffer.from(await part.save({ useObjectStreams: true }))), r.outputDir, `${name}-${label}.pdf`))
        })
        progress(index + 1, ranges.length)
        await new Promise(resolve => setImmediate(resolve))
      }
    } else if (r.mode === 'optimize') {
      // Re-saves with object streams; images are NOT recompressed, so image-heavy PDFs barely shrink.
      for (const [index, input] of r.files.entries()) {
        await attempt(input, async () => {
          check()
          const { bytes, pdf } = await loadPdf(input)
          const data = await pdf.save({ useObjectStreams: true })
          if (data.length >= bytes.length) throw new Error('Already optimized: no size reduction / Ya optimizado: sin reducción de tamaño')
          check()
          outputs.push(await writeNamedOutput(Readable.from(Buffer.from(data)), r.outputDir, `${path.parse(input).name}-optimized.pdf`))
        })
        progress(index + 1, r.files.length)
      }
    } else if (r.mode === 'heic') {
      for (const [index, input] of r.files.entries()) {
        await attempt(input, async () => {
          check()
          const data = await decodeHeic(input)
          check()
          outputs.push(await writeNamedOutput(Readable.from(data), r.outputDir, `${path.parse(input).name}.png`))
        })
        progress(index + 1, r.files.length)
      }
    } else if (r.mode === 'tiff') {
      for (const input of r.files) {
        const before = failures.length
        let pages = 1
        await attempt(input, async () => {
        const metadata = await sharp(input, { limitInputPixels: 40000000 }).metadata()
        if (metadata.format !== 'tiff') throw new Error('Select TIFF / Selecciona TIFF')
        const end = Math.min(r.last, metadata.pages ?? 1)
        if (r.first > end) throw new Error('Empty page range / Rango vacío')
        pages = end - r.first + 1
        for (let page = r.first; page <= end; page++) {
          check()
          const data = await sharp(input, { page: page - 1, pages: 1, limitInputPixels: 40000000 }).autoOrient().png().toBuffer()
          check()
          outputs.push(await writeNamedOutput(Readable.from(data), r.outputDir, `${path.parse(input).name}-${String(page).padStart(3, '0')}.png`))
          progress(page - r.first + 1, end - r.first + 1)
        }
        })
        if (failures.length > before) progress(pages, pages) // a failed file still completes its progress
      }
    } else if (r.mode === 'animation') {
      for (const [index, input] of r.files.entries()) {
        await attempt(input, async () => {
          check()
          const metadata = await sharp(input, { animated: true, limitInputPixels: 40000000 }).metadata()
          if (!['gif', 'webp'].includes(metadata.format ?? '') || (metadata.pages ?? 1) < 2 || (metadata.pages ?? 1) > 500) throw new Error('Select animated GIF/WebP, maximum 500 frames / Selecciona GIF/WebP animado, máximo 500 fotogramas')
          const data = await sharp(input, { animated: true, limitInputPixels: 40000000 }).webp({ lossless: true }).toBuffer()
          check()
          outputs.push(await writeNamedOutput(Readable.from(data), r.outputDir, `${path.parse(input).name}.webp`))
        })
        progress(index + 1, r.files.length)
      }
    } else if (r.mode === 'jxl') {
      for (const [index, input] of r.files.entries()) {
        await attempt(input, async () => {
          check()
          const data = await encodeJxl(await imageInput(input), r.lossless ?? true, r.quality ?? 85)
          check()
          outputs.push(await writeNamedOutput(Readable.from(data), r.outputDir, `${path.parse(input).name}.jxl`))
        })
        progress(index + 1, r.files.length)
      }
    } else if (r.mode === 'ico') {
      for (const [index, input] of r.files.entries()) {
        await attempt(input, async () => {
          check()
          const images: Buffer[] = []
          for (const size of [16, 32, 48, 64, 128, 256]) images.push(await sharp(await imageInput(input), { limitInputPixels: 40000000 }).autoOrient().resize(size, size, { fit: 'contain', background: '#00000000' }).png().toBuffer())
          const data = await pngToIco(images)
          check()
          outputs.push(await writeNamedOutput(Readable.from(data), r.outputDir, `${path.parse(input).name}.ico`))
        })
        progress(index + 1, r.files.length)
      }
    } else {
      const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
      const { createCanvas } = await import('@napi-rs/canvas')
      if ((await fs.stat(r.files[0])).size > 100 * 1024 * 1024) throw new Error('PDF exceeds 100 MB / PDF supera 100 MB')
      const pdfRoot = path.dirname(require.resolve('pdfjs-dist/package.json'))
      const loading = getDocument({ data: new Uint8Array(await fs.readFile(r.files[0])), password: r.password || undefined, useSystemFonts: true, cMapUrl: path.join(pdfRoot, 'cmaps') + '/', cMapPacked: true, standardFontDataUrl: path.join(pdfRoot, 'standard_fonts') + '/', wasmUrl: path.join(pdfRoot, 'wasm') + '/' })
      try {
        const pdf = await loading.promise.catch(error => {
          if (error?.name === 'PasswordException') throw new Error('Missing or incorrect PDF password / Falta la contraseña del PDF o es incorrecta')
          throw error
        })
        const end = Math.min(r.last, pdf.numPages)
        if (r.first > end) throw new Error('Page range is empty / Rango de páginas vacío')
        for (let number = r.first; number <= end; number++) {
          check()
          await attempt(`${r.files[0]}#${number}`, async () => {
            const page = await pdf.getPage(number)
            const viewport = page.getViewport({ scale: r.dpi / 72 })
            if (viewport.width * viewport.height > 40000000 || viewport.width > 30000 || viewport.height > 30000) throw new Error('Page exceeds 40 megapixels / Página supera 40 megapíxeles')
            const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
            try {
              await page.render({ canvasContext: canvas.getContext('2d') as never, canvas: canvas as never, viewport }).promise
              check()
              const jpeg = r.pageFormat === 'jpeg'
              const data = jpeg ? await canvas.encode('jpeg', { quality: r.quality ?? 90, resolution: r.dpi }) : await canvas.encode('png', { resolution: r.dpi })
              outputs.push(await writeNamedOutput(Readable.from(data), r.outputDir, `${path.parse(r.files[0]).name}-${String(number).padStart(3, '0')}.${jpeg ? 'jpg' : 'png'}`))
            } finally { canvas.width = 1; canvas.height = 1; page.cleanup() }
          })
          progress(number - r.first + 1, end - r.first + 1)
          await new Promise(resolve => setImmediate(resolve))
        }
      } finally { await loading.destroy() }
    }
    // Nothing succeeded: surface the first error instead of an empty "success".
    if (!outputs.length && failures.length) throw new Error(failures[0].message)
    return outputs
  } catch (error) {
    // A cancelled or wholly failed document job leaves no partial batch behind.
    await Promise.all(outputs.map(file => fs.rm(file, { force: true })))
    throw error
  }
}

