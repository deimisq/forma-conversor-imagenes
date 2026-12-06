import fs from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import sharp from 'sharp'
import type { Metadata } from 'sharp'
import { validateSettings } from '../shared/advanced-settings.ts'
import type { ConversionSettings } from '../shared/advanced-settings.ts'
import { applyWatermark } from './watermark.ts'
import { plannedFilename } from '../shared/naming.ts'
import { imageInput } from './image-input.ts'
import { assertHeicAvailable, encodeHeic } from './heic-output.ts'

// En Windows, la caché de archivos puede impedir mover un original ya procesado.
sharp.cache({ files: 0 })
// Three conversions run in parallel, so cap decoded size well below sharp's 268 MP default.
const maxInputPixels = 100000000

export type ConversionOptions = ConversionSettings & { files: string[]; outputDir: string; sourceRoots: Record<string, string>; sequence?: number[] }

export function validateConversionOptions(value: unknown): ConversionOptions {
  if (!value || typeof value !== 'object') throw new Error('Las opciones de conversión no son válidas.')
  const options = value as Record<string, unknown>
  if (!Array.isArray(options.files) || !options.files.length ||
      !options.files.every(file => typeof file === 'string' && !file.includes('\0') && path.isAbsolute(file))) {
    throw new Error('Selecciona archivos con rutas absolutas válidas.')
  }
  if (typeof options.outputDir !== 'string' || options.outputDir.includes('\0') ||
      (options.outputDir !== '' && !path.isAbsolute(options.outputDir))) {
    throw new Error('La carpeta de destino no es válida.')
  }
  const settings = validateSettings(options)
  const sourceRoots: Record<string, string> = Object.create(null)
  if (options.sourceRoots !== undefined) {
    if (!options.sourceRoots || typeof options.sourceRoots !== 'object' || Array.isArray(options.sourceRoots)) throw new Error('Las carpetas de origen no son válidas.')
    for (const file of options.files) {
      const root = (options.sourceRoots as Record<string, unknown>)[file]
      if (root === undefined) continue
      if (typeof root !== 'string' || root.includes('\0') || !path.isAbsolute(root) || !isInside(root, file)) throw new Error('Una imagen está fuera de su carpeta de origen.')
      sourceRoots[file] = root
    }
  }
  if (options.sequence !== undefined && (!Array.isArray(options.sequence) || options.sequence.length !== options.files.length || !options.sequence.every(index => Number.isSafeInteger(index) && index >= 0 && index <= 999999999))) throw new Error('La secuencia de nombres no es válida.')
  return { ...(options.sequence ? { sequence: [...options.sequence as number[]] } : {}), ...settings, files: [...options.files], outputDir: options.outputDir, sourceRoots }
}

// Drops duplicate paths (case-insensitive) and keeps each first-seen name sequence value aligned.
export function dedupeFiles(files: string[], sequence?: number[]) {
  const unique = new Map<string, { file: string; sequence?: number }>()
  files.forEach((file, index) => { const key = path.resolve(file).toLowerCase(); unique.set(key, { file, sequence: unique.get(key)?.sequence ?? sequence?.[index] }) })
  const entries = [...unique.values()]
  return { files: entries.map(entry => entry.file), sequence: sequence && entries.map(entry => entry.sequence as number) }
}

function isInside(root: string, file: string) {
  const relative = path.relative(root, file)
  return relative !== '' && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

// Planned output size (before any target-size reduction); also used for the {width}/{height} name tokens.
function outputSize(metadata: Metadata, settings: ConversionSettings) {
  const swapped = [5, 6, 7, 8].includes(metadata.orientation ?? 1) !== [90, 270].includes(settings.adjustments.rotation)
  const sourceWidth = metadata.width ?? 0
  const sourceHeight = metadata.pageHeight ?? metadata.height ?? 0
  const width = swapped ? sourceHeight : sourceWidth
  const height = swapped ? sourceWidth : sourceHeight
  if (!width || !height) throw new Error('No se pudieron leer las dimensiones de la imagen.')
  const r = settings.resize
  let scale = r.mode === 'width' ? r.width / width : r.mode === 'height' ? r.height / height
    : r.mode === 'bounds' ? Math.min(r.width / width, r.height / height) : r.mode === 'percentage' ? r.percentage / 100 : 1
  if (!r.allowEnlargement) scale = Math.min(1, scale)
  return ['cover', 'contain'].includes(r.mode) ? { width: r.width, height: r.height } : { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

function processingPixels(metadata: Metadata, settings: ConversionSettings) {
  const size = outputSize(metadata, settings)
  return Math.max((metadata.width ?? 0) * (metadata.height ?? 0), size.width * size.height)
}

// One settings object per output file: the main format plus the extra ones. Target size only applies where supported.
export function formatVariants(settings: ConversionSettings): ConversionSettings[] {
  return [settings.format, ...settings.outputs].map(format => ({ ...settings, format, outputs: [], target: settings.target.enabled && !['jpeg', 'webp', 'avif'].includes(format) ? { ...settings.target, enabled: false } : settings.target }))
}

export async function plannedOutputs(input: string, settings: ConversionSettings, index: number) {
  const pattern = settings.naming.enabled ? settings.naming.pattern : ''
  const size = /\{(?:width|height)\}/.test(pattern) ? outputSize(await sharp(await loadInput(input)).metadata(), settings) : {}
  return formatVariants(settings).map(variant => ({ settings: variant, filename: plannedFilename(input, variant, index, size) }))
}

export function destinationDirectory(outputDir: string, input: string, sourceRoot: string, preserveFolders: boolean) {
  if (!preserveFolders) return outputDir
  if (!isInside(sourceRoot, input)) throw new Error('La imagen está fuera de su carpeta de origen.')
  const directory = path.resolve(outputDir, path.basename(sourceRoot) || 'Imagenes', path.dirname(path.relative(sourceRoot, input)))
  if (!isInside(outputDir, path.join(directory, path.basename(input)))) throw new Error('El destino está fuera de la carpeta seleccionada.')
  return directory
}

function formatOptions(settings: ConversionSettings) {
  const { format, quality, adjustments, encoder } = settings
  if (format === 'jpeg') return { quality, progressive: adjustments.jpegProgressive, mozjpeg: encoder.jpegMozjpeg, chromaSubsampling: encoder.jpegChroma }
  if (format === 'webp') return { quality, lossless: adjustments.webpLossless }
  if (format === 'png') return { compressionLevel: encoder.pngCompression, ...(encoder.pngPalette ? { palette: true, colours: encoder.pngColours } : {}) }
  if (format === 'tiff') return {}
  if (format === 'avif') return { quality, effort: encoder.avifEffort, chromaSubsampling: encoder.avifChroma }
  return { quality }
}

// Read/decode the input once so repeated encodes (target search, preview) do not hit the disk again.
async function loadInput(input: string): Promise<Buffer> {
  const source = await imageInput(input)
  return typeof source === 'string' ? fs.readFile(source) : source
}

// `source` lets repeated encodes (target-size search) reuse an already decoded input.
export async function createEncoder(input: string, settings: ConversionSettings, source?: string | Buffer) {
  settings = validateSettings(settings)
  const adjustments = settings.adjustments
  let image = sharp(source ?? await imageInput(input), { animated: settings.format === 'gif', limitInputPixels: maxInputPixels }).autoOrient()
  // The watermark step rasterizes through a PNG buffer, so metadata is requested both before and after it.
  if (adjustments.metadata === 'keep') image = image.keepMetadata()
  if (adjustments.rotation) image = image.rotate(adjustments.rotation)
  if (adjustments.flip) image = image.flip()
  if (adjustments.flop) image = image.flop()
  if (adjustments.grayscale) image = image.grayscale()
  try {
    if (settings.watermark.mode !== 'none' && settings.watermark.opacity > 0) {
      const metadata = await image.metadata()
      if (settings.format === 'gif' && (metadata.pages ?? 1) > 1) throw new Error('Las marcas de agua en GIF animados todavía no están disponibles. Desactiva la marca o elige un formato estático.')
      if (processingPixels(metadata, settings) > 40000000) throw new Error('Las marcas de agua admiten hasta 40 megapíxeles tanto en el original como en el resultado. Reduce la ampliación o desactiva la marca.')
    }
    const resize = settings.resize
    if (resize.mode !== 'none') {
      let width: number | undefined
      let height: number | undefined
      if (resize.mode === 'percentage') {
        const metadata = await image.metadata()
        const swapped = [5, 6, 7, 8].includes(metadata.orientation ?? 1) !== [90, 270].includes(adjustments.rotation)
        const inputWidth = metadata.width
        const inputHeight = metadata.pageHeight ?? metadata.height
        if (!inputWidth || !inputHeight) throw new Error('No se pudieron leer las dimensiones de la imagen.')
        width = Math.max(1, Math.round((swapped ? inputHeight : inputWidth) * resize.percentage / 100))
        height = Math.max(1, Math.round((swapped ? inputWidth : inputHeight) * resize.percentage / 100))
      } else {
        if (resize.mode !== 'height') width = resize.width
        if (resize.mode !== 'width') height = resize.height
      }
      image = image.resize({ width, height, fit: resize.mode === 'cover' ? 'cover' : resize.mode === 'contain' ? 'contain' : 'inside', background: adjustments.background, withoutEnlargement: !resize.allowEnlargement })
    }
    image = await applyWatermark(image, settings.watermark)
    if (adjustments.metadata === 'keep') image = image.keepMetadata()
    if (settings.format === 'jpeg') image = image.flatten({ background: adjustments.background })
    if (adjustments.metadata === 'color') image = image.withIccProfile('srgb')
    // HEIC: sharp only does the processing; heic-output.ts encodes this PNG with the Windows encoder.
    return settings.format === 'heic' ? image.png({ compressionLevel: 1 }) : image.toFormat(settings.format, formatOptions(settings))
  } catch (error) {
    image.destroy()
    throw error
  }
}

// La apertura exclusiva reserva el destino incluso entre procesos distintos.
export async function writeNamedOutput(encoder: Readable, outputDir: string, filename: string): Promise<string> {
  if (path.basename(filename) !== filename || filename.includes('\0')) throw new Error('El nombre de salida no es válido.')
  const extension = path.extname(filename)
  const base = path.basename(filename, extension)
  let suffix = 1
  while (true) {
    const output = path.join(outputDir, `${base}${suffix === 1 ? '' : `-${suffix}`}${extension}`)
    let handle
    try {
      handle = await fs.open(output, 'wx')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') { suffix++; continue }
      throw error
    }
    try {
      await pipeline(encoder, handle.createWriteStream())
      return output
    } catch (error) {
      await handle.close().catch(() => {})
      await fs.rm(output, { force: true })
      throw error
    }
  }
}

export async function createPreview(input: string, settings: ConversionSettings, index: number) {
  await assertHeicAvailable(settings)
  const source = await loadInput(input)
  const sourceMetadata = await sharp(source, { animated: settings.format === 'gif' }).metadata()
  if (processingPixels(sourceMetadata, settings) > 40000000) throw new Error('La vista previa admite hasta 40 megapíxeles tanto en el original como en el resultado.')
  const buffer = settings.target.enabled ? await encodeTarget(input, settings, source) : await (await createEncoder(input, settings, source)).toBuffer()
  // The HEIC preview shows the processed pixels (PNG) but reports the real encoded size.
  const outputBytes = settings.format === 'heic' ? (await encodeHeic(buffer, settings.quality)).length : buffer.length
  const metadata = await sharp(buffer).metadata()
  const filename = plannedFilename(input, settings, index, { width: metadata.width, height: metadata.pageHeight ?? metadata.height })
  const thumbnail = await sharp(buffer).resize({ width: 640, height: 480, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  const original = await sharp(source, { limitInputPixels: maxInputPixels }).autoOrient().resize({ width: 640, height: 480, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  return { filename, outputBytes, originalDataUrl: `data:image/png;base64,${original.toString('base64')}`, width: metadata.width ?? 0, height: metadata.pageHeight ?? metadata.height ?? 0, animated: (metadata.pages ?? 1) > 1, dataUrl: `data:image/png;base64,${thumbnail.toString('base64')}` }
}

// Bounded search: maximize quality within the requested byte limit, then optionally
// reduce dimensions. Never write a result larger than the requested limit.
export async function encodeTarget(input: string, settings: ConversionSettings, loaded?: Buffer): Promise<Buffer> {
  const options = validateSettings(settings)
  if (!options.target.enabled) return (await createEncoder(input, options, loaded)).toBuffer()
  const source = loaded ?? await loadInput(input)
  const metadata = await sharp(source).metadata()
  if (processingPixels(metadata, options) > 40000000) throw new Error('El peso objetivo admite hasta 40 megapíxeles.')
  const limit = options.target.maxKB * 1024
  let resize = options.resize
  for (let stage = 0; stage < (options.target.allowResize ? 7 : 1); stage++) {
    let low = options.target.minQuality
    let high = options.quality
    let best: Buffer | undefined
    let last: Buffer | undefined
    while (low <= high) {
      const quality = Math.floor((low + high) / 2)
      last = await (await createEncoder(input, { ...options, resize, quality }, source)).toBuffer()
      if (last.length <= limit) { best = last; low = quality + 1 }
      else high = quality - 1
    }
    if (best) return best
    if (!options.target.allowResize || !last) break
    const result = await sharp(last).metadata()
    const width = Math.max(1, Math.floor((result.width || 1) * .75))
    const height = Math.max(1, Math.floor((result.height || 1) * .75))
    if (width === 1 && height === 1 && stage > 0) break
    resize = { ...resize, mode: options.resize.mode === 'cover' || options.resize.mode === 'contain' ? options.resize.mode : 'bounds', width, height, allowEnlargement: false }
  }
  throw new Error('No se pudo alcanzar el peso objetivo. Permite reducir dimensiones, baja la calidad mínima o aumenta el límite.')
}

export async function createOutputEncoder(input: string, settings: ConversionSettings): Promise<Readable> {
  // The encoded file is buffered here so writeNamedOutput keeps its exclusive-create (never overwrite) guarantee.
  if (settings.format === 'heic') return Readable.from([await encodeHeic(await (await createEncoder(input, settings)).toBuffer(), settings.quality)])
  return settings.target.enabled ? Readable.from([await encodeTarget(input, settings)]) : createEncoder(input, settings)
}
