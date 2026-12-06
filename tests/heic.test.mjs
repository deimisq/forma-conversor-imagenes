import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { createLineSplitter, encodeJob, parseProbe, parseResult } from '../electron/heic-protocol.ts'
import { assertHeicAvailable, encodeHeic, probeHeicOutput, stopHeicProcess } from '../electron/heic-output.ts'
import { createOutputEncoder, formatVariants } from '../electron/conversion.ts'
import { defaultSettings, validateSettings } from '../shared/advanced-settings.ts'
import { parseCliArgs } from '../shared/cli-args.ts'
import { toolMessage } from '../shared/tool-errors.ts'

test('encodeJob escapa caracteres no ASCII y termina en salto de línea', () => {
  const line = encodeJob({ id: 3, input: 'C:\Usuarios\José\a.png', output: 'C:\t\o.heic', quality: 0.8 })
  assert.ok(line.endsWith('\n') && !line.slice(0, -1).includes('\n'))
  assert.ok(/^[\x20-\x7e]*\n$/.test(line))
  assert.deepEqual(JSON.parse(line), { id: 3, input: 'C:\Usuarios\José\a.png', output: 'C:\t\o.heic', quality: 0.8 })
})

test('parseResult valida el formato y tolera BOM y basura', () => {
  assert.deepEqual(parseResult('\uFEFF{"id":7,"ok":true,"error":""}'), { id: 7, ok: true, error: '' })
  assert.deepEqual(parseResult('{"id":null,"ok":false,"error":"x"}'), { id: null, ok: false, error: 'x' })
  for (const bad of ['', 'WARNING: algo', '{"id":1}', '[]', 'null']) assert.equal(parseResult(bad), undefined)
})

test('parseProbe devuelve no disponible ante salida ilegible', () => {
  assert.deepEqual(parseProbe('{"available":true,"reason":""}'), { available: true, reason: '' })
  assert.equal(parseProbe('{"available":false,"reason":"sin extensión"}').available, false)
  assert.equal(parseProbe('basura').available, false)
})

test('el separador de líneas reúne fragmentos y descarta líneas vacías', () => {
  const split = createLineSplitter()
  assert.deepEqual(split('{"id":1,"ok":tr'), [])
  assert.deepEqual(split('ue}\r\n\n{"id":2'), ['{"id":1,"ok":true}'])
  assert.deepEqual(split(',"ok":false}\n'), ['{"id":2,"ok":false}'])
})

test('HEIC se acepta en los ajustes y desactiva el peso objetivo', () => {
  const settings = { ...defaultSettings(), format: 'heic', outputs: ['png'] }
  assert.equal(validateSettings(settings).format, 'heic')
  assert.equal(validateSettings({ ...defaultSettings(), outputs: ['heic'] }).outputs[0], 'heic')
  assert.throws(() => validateSettings({ ...settings, target: { enabled: true, maxKB: 100, minQuality: 30, allowResize: false } }), /JPEG, WebP y AVIF/)
  const targeted = { ...defaultSettings(), format: 'webp', outputs: ['heic'], target: { enabled: true, maxKB: 100, minQuality: 30, allowResize: false } }
  assert.deepEqual(formatVariants(targeted).map(variant => [variant.format, variant.target.enabled]), [['webp', true], ['heic', false]])
  assert.equal(parseCliArgs(['--convert', 'a', '--out', 'o', '--format', 'heic']).format, 'heic')
})

test('HEIC se rechaza con error traducido cuando la extensión no está disponible', async () => {
  const unavailable = async () => ({ available: false, reason: 'no' })
  await assert.rejects(assertHeicAvailable({ format: 'heic', outputs: [] }, unavailable), error => {
    assert.match(toolMessage(error, 'es'), /extensión HEVC/)
    assert.match(toolMessage(error, 'en'), /HEVC Video Extensions/)
    return true
  })
  await assert.rejects(assertHeicAvailable({ format: 'png', outputs: ['heic'] }, unavailable))
  await assertHeicAvailable({ format: 'png', outputs: ['webp'] }, unavailable)
  await assertHeicAvailable({ format: 'heic', outputs: [] }, async () => ({ available: true, reason: '' }))
})

const probe = process.platform === 'win32' ? await probeHeicOutput() : { available: false }

test('codifica un PNG a HEIC real con el codificador de Windows', { skip: !probe.available && 'requiere Windows con la extensión HEVC' }, async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-heic-test-'))
  try {
    const png = await sharp({ create: { width: 64, height: 48, channels: 4, background: { r: 30, g: 120, b: 200, alpha: 0.6 } } }).png().toBuffer()
    const input = path.join(directory, 'in.png')
    await fs.writeFile(input, png)
    // Two sequential jobs reuse the same process; the pipeline path writes through createOutputEncoder.
    for (const quality of [30, 90]) {
      const heic = await encodeHeic(png, quality)
      assert.equal(heic.subarray(4, 8).toString('latin1'), 'ftyp')
      assert.ok(['heic', 'heix', 'mif1'].includes(heic.subarray(8, 12).toString('latin1')))
    }
    const stream = await createOutputEncoder(input, { ...defaultSettings(), format: 'heic', quality: 70 })
    const chunks = []
    for await (const chunk of stream) chunks.push(chunk)
    assert.equal(Buffer.concat(chunks).subarray(4, 8).toString('latin1'), 'ftyp')
  } finally {
    stopHeicProcess()
    await fs.rm(directory, { recursive: true, force: true })
  }
})
