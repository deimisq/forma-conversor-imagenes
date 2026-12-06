import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { defaultSettings, validateSettings } from '../shared/advanced-settings.ts'
import { plannedFilename } from '../shared/naming.ts'
import { createEncoder, plannedOutputs, validateConversionOptions } from '../electron/conversion.ts'

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-features-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
  const input = path.join(dir, 'photo.jpg')
  await sharp({ create: { width: 64, height: 32, channels: 3, background: 'red' } }).withExif({ IFD0: { Artist: 'Private author' } }).jpeg().toFile(input)
  return { dir, input, settings: defaultSettings() }
}

test('los ajustes antiguos sin campos nuevos se normalizan y los valores inválidos se rechazan', () => {
  const old = defaultSettings(); delete old.encoder; delete old.outputs; delete old.naming.pattern
  const valid = validateSettings(old)
  assert.deepEqual(valid.encoder, defaultSettings().encoder)
  assert.deepEqual(valid.outputs, [])
  assert.equal(valid.naming.pattern, '')
  assert.equal(validateSettings({ ...defaultSettings(), adjustments: { ...defaultSettings().adjustments, metadata: 'keep' } }).adjustments.metadata, 'keep')
  assert.deepEqual(validateSettings({ ...defaultSettings(), outputs: ['png', 'webp', 'png'] }).outputs, ['png'])
  for (const bad of [{ encoder: { ...defaultSettings().encoder, avifEffort: 10 } }, { encoder: { ...defaultSettings().encoder, jpegChroma: '4:1:1' } }, { outputs: ['bmp'] },
    { naming: { ...defaultSettings().naming, pattern: '{foo}' } }, { naming: { ...defaultSettings().naming, pattern: 'a/b' } }]) assert.throws(() => validateSettings({ ...defaultSettings(), ...bad }))
})

test('el codificador predeterminado produce los mismos bytes que Sharp sin opciones nuevas', async t => {
  const { input, settings } = await fixture(t)
  for (const [format, expected] of [['avif', sharp(input).autoOrient().avif({ quality: settings.quality })], ['jpeg', sharp(input).autoOrient().flatten({ background: '#ffffff' }).jpeg({ quality: settings.quality, progressive: false })], ['png', sharp(input).autoOrient().png()]]) {
    const actual = await (await createEncoder(input, { ...settings, format })).toBuffer()
    assert.ok(actual.equals(await expected.toBuffer()), format)
  }
})

test('las opciones de codificador cambian la salida de PNG y JPEG', async t => {
  const { input, settings } = await fixture(t)
  const png = await (await createEncoder(input, { ...settings, format: 'png', encoder: { ...settings.encoder, pngPalette: true, pngColours: 4 } })).toBuffer()
  assert.equal((await sharp(png).metadata()).isPalette, true)
  const jpeg = await (await createEncoder(input, { ...settings, format: 'jpeg', encoder: { ...settings.encoder, jpegChroma: '4:4:4' } })).toBuffer()
  assert.equal((await sharp(jpeg).metadata()).chromaSubsampling, '4:4:4')
})

test('conservar todo mantiene EXIF, también con marca de agua; el valor predeterminado lo elimina', async t => {
  const { input, settings } = await fixture(t)
  settings.format = 'jpeg'
  assert.equal((await sharp(await (await createEncoder(input, settings)).toBuffer()).metadata()).exif, undefined)
  settings.adjustments.metadata = 'keep'
  for (const mode of ['none', 'text']) {
    settings.watermark = { ...settings.watermark, mode, text: 'x' }
    const exif = (await sharp(await (await createEncoder(input, settings)).toBuffer()).metadata()).exif
    assert.ok(exif?.toString('latin1').includes('Private author'), mode)
  }
})

test('el patrón de nombre admite etiquetas, respeta la numeración y se sanea para Windows', () => {
  const settings = defaultSettings()
  settings.naming = { ...settings.naming, enabled: true, pattern: '{name}_{n}_{width}x{height}_{format}_{date}', start: 7, padding: 3 }
  assert.match(plannedFilename('C:/a/foto.png', settings, 2, { width: 10, height: 5 }), /^foto_009_10x5_webp_\d{4}-\d{2}-\d{2}\.webp$/)
  assert.equal(plannedFilename('C:/a/foto.png', settings, 0, { format: 'jpeg', date: new Date(2026, 0, 5) }).slice(0, 25), 'foto_007_wxh_jpg_2026-01-')
  settings.naming.pattern = 'con'
  assert.throws(() => plannedFilename('C:/a/foto.png', settings, 0))
  settings.naming = { ...settings.naming, pattern: '', prefix: 'p-', suffix: '', keepOriginalName: true, numbered: false }
  assert.equal(plannedFilename('C:/a/foto.png', settings, 0), 'p-foto.webp')
})

test('varios formatos generan un archivo por formato con tamaño real y sin peso objetivo donde no aplica', async t => {
  const { input } = await fixture(t)
  const options = validateConversionOptions({ ...defaultSettings(), format: 'jpeg', outputs: ['png', 'avif'], target: { enabled: true, maxKB: 100, minQuality: 30, allowResize: false },
    naming: { ...defaultSettings().naming, enabled: true, pattern: '{name}-{width}x{height}' }, resize: { ...defaultSettings().resize, mode: 'width', width: 32 }, files: [input], outputDir: '' })
  const planned = await plannedOutputs(input, options, 0)
  assert.deepEqual(planned.map(item => item.filename), ['photo-32x16.jpg', 'photo-32x16.png', 'photo-32x16.avif'])
  assert.deepEqual(planned.map(item => item.settings.target.enabled), [true, false, true])
  for (const item of planned) assert.equal((await sharp(await (await createEncoder(input, item.settings)).toBuffer()).metadata()).format, item.settings.format === 'jpeg' ? 'jpeg' : item.settings.format === 'png' ? 'png' : 'heif')
})
