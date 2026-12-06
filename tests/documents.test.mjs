import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { Worker } from 'node:worker_threads'
import sharp from 'sharp'
import { convertDocuments, validateDocumentRequest, parsePageRanges } from '../electron/documents.ts'
import { decodeBmp, imageInput } from '../electron/image-input.ts'
import { gzipSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { toolMessage } from '../shared/tool-errors.ts'
import PDFDocument from 'pdfkit'
import { PDFDocument as PdfLib } from 'pdf-lib'
import { createEncoder, createPreview, dedupeFiles } from '../electron/conversion.ts'
import { defaultSettings } from '../shared/advanced-settings.ts'
import { supportedInputs } from '../electron/files.ts'

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-docs-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
  const files = []
  for (const color of ['red', 'blue']) { const input = path.join(dir, `${color}.png`); await sharp({ create: { width: 100, height: 50, channels: 3, background: color } }).png().toFile(input); files.push(input) }
  return { dir, files, request: { mode: 'pdf', files, outputDir: path.join(dir, 'out'), paper: 'image', margin: 0, dpi: 72, first: 1, last: 1000 } }
}
test('PDF preserves page order and physical size; renders selected pages locally', async t => {
  const { request } = await fixture(t)
  const progress = []
  const [pdf] = await convertDocuments(request, () => false, (done, total) => progress.push([done, total]))
  assert.equal((await fs.readFile(pdf)).subarray(0, 5).toString(), '%PDF-')
  assert.deepEqual(progress, [[1, 2], [2, 2]])
  const outputs = await convertDocuments({ ...request, mode: 'pages', files: [pdf], first: 2, last: 2 }, () => false, () => {})
  assert.equal(outputs.length, 1)
  const image = await sharp(outputs[0]).raw().toBuffer({ resolveWithObject: true })
  assert.equal(image.info.width, 100); assert.equal(image.info.height, 50)
  assert.ok(image.data[2] > 200); assert.ok(image.data[0] < 30)
  const [second] = await convertDocuments(request, () => false, () => {})
  assert.notEqual(second, pdf)
})
test('PDF cancellation removes partial output and leaves original files intact', async t => {
  const { request } = await fixture(t)
  const original = await fs.readFile(request.files[0]); let stop = false
  await assert.rejects(convertDocuments(request, () => stop, () => { stop = true }), /Cancel/)
  assert.deepEqual(await fs.readdir(request.outputDir), [])
  assert.deepEqual(await fs.readFile(request.files[0]), original)
})
test('ICO container includes six sizes and does not overwrite originals', async t => {
  const { request } = await fixture(t)
  const outputs = await convertDocuments({ ...request, mode: 'ico', files: request.files.slice(0, 1) }, () => false, () => {})
  const ico = await fs.readFile(outputs[0])
  assert.equal(ico.readUInt16LE(2), 1); assert.equal(ico.readUInt16LE(4), 6)
  assert.deepEqual(Array.from({ length: 6 }, (_, index) => ico[6 + index * 16] || 256), [16, 32, 48, 64, 128, 256])
})
test('document IPC validates limits, absolute paths and ranges', () => {
  const valid = { mode: 'pdf', files: [path.resolve('a.png')], outputDir: path.resolve('out'), paper: 'A4', margin: 20, dpi: 150, first: 1, last: 1000 }
  assert.doesNotThrow(() => validateDocumentRequest(valid))
  for (const change of [{ dpi: 601 }, { margin: -1 }, { files: ['relative.png'] }, { first: 3, last: 2 }, { mode: 'pages' }, { outputDir: 'relative' }]) assert.throws(() => validateDocumentRequest({ ...valid, ...change }))
})
test('BMP 24-bit padding, bottom-up and top-down rows decode correctly; malformed files rejected', async () => {
  const pixels = async png => [...await sharp(png).raw().toBuffer()]
  const bmp = Buffer.alloc(62); bmp.write('BM'); bmp.writeUInt32LE(62, 2); bmp.writeUInt32LE(54, 10); bmp.writeUInt32LE(40, 14); bmp.writeInt32LE(1, 18); bmp.writeInt32LE(2, 22); bmp.writeUInt16LE(1, 26); bmp.writeUInt16LE(24, 28)
  bmp.set([255, 0, 0, 0, 0, 0, 255, 0], 54)
  assert.deepEqual(await pixels(await decodeBmp(bmp)), [255, 0, 0, 0, 0, 255])
  bmp.writeInt32LE(-2, 22); assert.deepEqual(await pixels(await decodeBmp(bmp)), [0, 0, 255, 255, 0, 0])
  await assert.rejects(decodeBmp(bmp.subarray(0, 58)), /incompleto/)
  // 32-bit rows need no padding; alpha is dropped as before.
  const wide = Buffer.alloc(62); bmp.copy(wide, 0, 0, 54); wide.writeInt32LE(1, 18); wide.writeInt32LE(2, 22); wide.writeUInt16LE(32, 28); wide.set([255, 0, 0, 9, 0, 0, 255, 9], 54)
  assert.deepEqual(await pixels(await decodeBmp(wide)), [255, 0, 0, 0, 0, 255])
  bmp.writeInt32LE(100000000, 18); await assert.rejects(decodeBmp(bmp), /40 MP/)
})
test('SVGZ is normalized to SVG and can be encoded', async t => {
  const { dir } = await fixture(t)
  const svg = path.join(dir, 'test.svgz'); await fs.writeFile(svg, gzipSync('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="3"><rect width="2" height="3" fill="red"/></svg>'))
  const metadata = await sharp(await imageInput(svg)).metadata(); assert.equal(metadata.width, 2); assert.equal(metadata.height, 3)
})
test('JPEG XL lossless output round-trips RGBA pixels through the independent decoder', async t => {
  const { request } = await fixture(t)
  const [output] = await convertDocuments({ ...request, mode: 'jxl', files: request.files.slice(0, 1), lossless: true }, () => false, () => {})
  const { default: decode, init } = await import('@jsquash/jxl/decode.js')
  const require = createRequire(import.meta.url)
  const root = path.dirname(require.resolve('@jsquash/jxl/package.json'))
  await init({ wasmBinary: await fs.readFile(path.join(root, 'codec/dec/jxl_dec.wasm')) })
  const bytes = await fs.readFile(output)
  const decoded = await decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const original = await sharp(request.files[0]).ensureAlpha().raw().toBuffer()
  assert.equal(decoded.width, 100); assert.equal(decoded.height, 50)
  assert.deepEqual(Buffer.from(decoded.data), original)
})
test('animated WebP preserves frame count, timings and loop', async t => {
  const { dir, request } = await fixture(t)
  const input = path.join(dir, 'animation.gif')
  const pixels = Buffer.from([255,0,0,255, 0,0,255,255])
  await sharp(pixels, { raw: { width: 1, height: 2, channels: 4, pageHeight: 1 } }).gif({ delay: [100, 200], loop: 3 }).toFile(input)
  const [output] = await convertDocuments({ ...request, mode: 'animation', files: [input] }, () => false, () => {})
  const metadata = await sharp(output, { animated: true }).metadata()
  assert.equal(metadata.pages, 2); assert.deepEqual(metadata.delay, [100, 200]); assert.equal(metadata.loop, 3)
})
test('TIFF page extraction selects the requested page', async t => {
  const { dir, request } = await fixture(t)
  const input = path.join(dir, 'pages.tiff')
  await sharp(Buffer.from([255,0,0, 0,0,255]), { raw: { width: 1, height: 2, channels: 3, pageHeight: 1 } }).tiff({ compression: 'lzw' }).toFile(input)
  const [output] = await convertDocuments({ ...request, mode: 'tiff', files: [input], first: 2, last: 2 }, () => false, () => {})
  assert.deepEqual([...await sharp(output).removeAlpha().raw().toBuffer()], [0,0,255])
})
test('a failed item keeps new outputs and never touches pre-existing files', async t => {
  const { request } = await fixture(t)
  await fs.mkdir(request.outputDir)
  const existing = path.join(request.outputDir, 'red.ico'); await fs.writeFile(existing, 'existing')
  const failures = []
  const outputs = await convertDocuments({ ...request, mode: 'ico', files: [request.files[0], path.join(request.outputDir, 'missing.png')] }, () => false, () => {}, failures)
  assert.equal(outputs.length, 1); assert.equal(failures.length, 1)
  assert.equal((await fs.readdir(request.outputDir)).length, 2)
  assert.equal(await fs.readFile(existing, 'utf8'), 'existing')
})
test('individual PDFs and automatic paper orientation produce complete documents', async t => {
  const { request } = await fixture(t)
  const outputs = await convertDocuments({ ...request, separate: true, paper: 'A4', orientation: 'auto' }, () => false, () => {})
  assert.equal(outputs.length, 2)
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  for (const output of outputs) {
    const loading = getDocument({ data: new Uint8Array(await fs.readFile(output)) })
    try {
      const pdf = await loading.promise; assert.equal(pdf.numPages, 1)
      const page = await pdf.getPage(1); const viewport = page.getViewport({ scale: 1 })
      assert.ok(viewport.width > viewport.height)
    } finally { await loading.destroy() }
  }
})
test('known document errors are localized while unexpected messages stay private', () => {
  const error = new Error('PDF exceeds 100 MB / PDF supera 100 MB')
  assert.equal(toolMessage(error, 'es'), 'PDF supera 100 MB')
  assert.equal(toolMessage(error, 'en'), 'PDF exceeds 100 MB')
  assert.ok(!toolMessage(new Error('private C:/users/example'), 'en').includes('C:/'))
})
test('encrypted PDF requires the supplied password and exports JPEG pages', async t => {
  const { dir, request } = await fixture(t)
  const doc = new PDFDocument({ userPassword: 'forma-test', ownerPassword: 'owner-test', size: [100, 50] })
  const chunks = []; doc.on('data', chunk => chunks.push(chunk))
  const finished = new Promise(resolve => doc.on('end', resolve))
  doc.rect(0, 0, 100, 50).fill('red'); doc.end(); await finished
  const file = path.join(dir, 'encrypted.pdf'); await fs.writeFile(file, Buffer.concat(chunks))
  for (const password of ['', 'wrong']) await assert.rejects(convertDocuments({ ...request, mode: 'pages', files: [file], password }, () => false, () => {}), /contraseña/)
  const [output] = await convertDocuments({ ...request, mode: 'pages', files: [file], password: 'forma-test', pageFormat: 'jpeg', quality: 92 }, () => false, () => {})
  const metadata = await sharp(output).metadata()
  assert.equal(metadata.format, 'jpeg'); assert.equal(metadata.width, 100)
  assert.equal(metadata.density, 72)
  assert.deepEqual((await fs.readdir(request.outputDir)).filter(file => file.endsWith('.jpg')).length, 1)
})
test('JPEG XL input supports image conversion and original/result preview', async t => {
  const { request } = await fixture(t)
  const [jxl] = await convertDocuments({ ...request, mode: 'jxl', files: request.files.slice(0, 1), lossless: true }, () => false, () => {})
  const settings = defaultSettings(); settings.format = 'png'
  const encoded = await (await createEncoder(jxl, settings)).toBuffer()
  assert.equal((await sharp(encoded).metadata()).width, 100)
  const preview = await createPreview(jxl, settings, 0)
  assert.ok(preview.originalDataUrl.startsWith('data:image/png;base64,'))
  assert.equal(preview.width, 100)
  const corrupt = path.join(request.outputDir, 'corrupt.jxl')
  await fs.writeFile(corrupt, 'not a JPEG XL image')
  await assert.rejects(imageInput(corrupt))
})
test('a failing file keeps finished outputs and is reported; cancellation still rolls back', async t => {
  const { dir, request } = await fixture(t)
  const bad = path.join(dir, 'bad.png'); await fs.writeFile(bad, 'not an image')
  const files = [request.files[0], bad, request.files[1]], failures = []
  const outputs = await convertDocuments({ ...request, mode: 'ico', files }, () => false, () => {}, failures)
  assert.deepEqual(outputs.map(file => path.basename(file)), ['red.ico', 'blue.ico'])
  assert.deepEqual(failures.map(failure => failure.file), [bad])
  for (const file of outputs) assert.ok((await fs.stat(file)).size > 0)
  await assert.rejects(convertDocuments({ ...request, mode: 'ico', files: [bad] }, () => false, () => {}), Error)
  let stop = false, written = 0
  await assert.rejects(convertDocuments({ ...request, outputDir: path.join(dir, 'cancel'), mode: 'ico', files: request.files }, () => stop, () => { written++; stop = true }), /Cancel/)
  assert.deepEqual(await fs.readdir(path.join(dir, 'cancel')), [])
})
test('dedupeFiles keeps name sequence aligned with unique files', () => {
  const result = dedupeFiles(['/a/x.png', '/a/y.png', '/A/X.png', '/a/z.png'], [10, 11, 12, 13])
  assert.equal(result.files.length, 3)
  assert.deepEqual(result.sequence, [10, 11, 13])
  assert.equal(dedupeFiles(['/a/x.png']).sequence, undefined)
})

test('PDF merge, split, optimize and ranges', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-pdf-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
  const make = async (name, pages, encrypt) => {
    const doc = await PdfLib.create()
    for (let i = 0; i < pages; i++) doc.addPage([100 + i, 100]).drawText(`page ${i}`)
    const file = path.join(dir, name); await fs.writeFile(file, await doc.save({ useObjectStreams: false })); return file
  }
  const a = await make('a.pdf', 3), b = await make('b.pdf', 2)
  const base = { files: [a], outputDir: path.join(dir, 'out'), paper: 'A4', margin: 0, dpi: 72, first: 1, last: 1000 }
  const count = async file => (await PdfLib.load(await fs.readFile(file))).getPageCount()
  assert.deepEqual(parsePageRanges('1-3, 5,8-10', 10), [[1, 3], [5, 5], [8, 10]])
  assert.equal(parsePageRanges('', 4).length, 4)
  for (const bad of ['0', '3-1', 'a', '1-', '11', '1,,x']) assert.throws(() => parsePageRanges(bad, 10), /Invalid page ranges|exceeds/)
  const [merged] = await convertDocuments({ ...base, mode: 'merge', files: [b, a] }, () => false, () => {})
  assert.equal(await count(merged), 5)
  const parts = await convertDocuments({ ...base, mode: 'split', files: [merged], ranges: '1-2,5' }, () => false, () => {})
  assert.deepEqual(await Promise.all(parts.map(count)), [2, 1])
  assert.equal((await convertDocuments({ ...base, mode: 'split' }, () => false, () => {})).length, 3)
  await assert.rejects(convertDocuments({ ...base, mode: 'split', ranges: '9' }, () => false, () => {}), /exceeds the document/)
  assert.throws(() => validateDocumentRequest({ ...base, mode: 'merge' }), /two or more/)
  const [small] = await convertDocuments({ ...base, mode: 'optimize' }, () => false, () => {})
  assert.ok((await fs.stat(small)).size < (await fs.stat(a)).size)
  await assert.rejects(convertDocuments({ ...base, mode: 'optimize', files: [small] }, () => false, () => {}), /no size reduction/)
  const encrypted = path.join(dir, 'enc.pdf')
  await fs.writeFile(encrypted, (await fs.readFile(a)).toString('latin1').replace('/Root', '/Encrypt << /Filter /Standard >> /Root'), 'latin1')
  await assert.rejects(convertDocuments({ ...base, mode: 'merge', files: [a, encrypted] }, () => false, () => {}), /Encrypted|encrypted|Encrypt/)
})
test('HEIC/HEIF are queue inputs decoded in a worker; invalid files fail with a known error', async t => {
  const { dir } = await fixture(t)
  assert.ok(supportedInputs.has('.heic') && supportedInputs.has('.heif'))
  const bad = path.join(dir, 'bad.heic'); await fs.writeFile(bad, 'not a heic')
  await assert.rejects(imageInput(bad), /No HEIC image/)
  // No HEIC encoder is available offline, so the real decode needs a sample (e.g. libheif's example.heic) via FORMA_HEIC_FIXTURE.
  if (!process.env.FORMA_HEIC_FIXTURE) return t.diagnostic('FORMA_HEIC_FIXTURE not set: skipped real HEIC decode')
  const settings = defaultSettings(); settings.format = 'webp'
  const metadata = await sharp(await (await createEncoder(process.env.FORMA_HEIC_FIXTURE, settings)).toBuffer()).metadata()
  assert.equal(metadata.format, 'webp'); assert.ok(metadata.width > 0 && metadata.height > 0)
})
test('document worker thread posts structured-cloneable messages and reports outputs and failures', async t => {
  const { dir, files, request } = await fixture(t)
  const bad = path.join(dir, 'bad.png'); await fs.writeFile(bad, 'not an image')
  const cancel = new SharedArrayBuffer(4)
  const worker = new Worker(new URL('../electron/document-worker.ts', import.meta.url), { workerData: { request: { ...request, files: [...files, bad], separate: true }, cancel }, execArgv: ['--experimental-strip-types'] })
  t.after(() => worker.terminate())
  const messages = []
  await new Promise((resolve, reject) => { worker.on('message', m => { messages.push(m); if (m.type === 'done' || m.type === 'error') resolve() }); worker.on('error', reject) })
  const done = messages.find(m => m.type === 'done')
  assert.ok(done, JSON.stringify(messages))
  assert.equal(done.outputs.length, 2)
  assert.equal(done.failures.length, 1)
  assert.deepEqual(messages.filter(m => m.type === 'output').map(m => m.file), done.outputs)
  assert.ok(messages.some(m => m.type === 'progress'))
  structuredClone(done)
})
