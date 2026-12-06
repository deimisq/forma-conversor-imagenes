import { namingTokens } from './advanced-settings.ts'
import type { ConversionSettings, OutputFormat } from './advanced-settings.ts'

// {width}/{height} use `info` (output size, planned by the caller); without it they show "w"/"h" as placeholders.
export function plannedFilename(input: string, settings: ConversionSettings, index: number, info: { width?: number; height?: number; format?: OutputFormat; date?: Date } = {}) {
  const filename = input.split(/[\\/]/).pop() ?? ''
  const dot = filename.lastIndexOf('.')
  const stem = dot > 0 ? filename.slice(0, dot) : filename
  const n = settings.naming
  const format = info.format ?? settings.format
  const extension = format === 'jpeg' ? 'jpg' : format
  const number = String(n.start + index).padStart(n.padding, '0')
  const day = info.date ?? new Date()
  const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
  const tokens: Record<string, string> = { '{name}': stem, '{n}': number, '{date}': date, '{width}': String(info.width ?? 'w'), '{height}': String(info.height ?? 'h'), '{format}': extension }
  const base = n.enabled && n.pattern
    ? n.pattern.replace(namingTokens, token => tokens[token])
    : n.enabled
    ? `${n.prefix}${n.keepOriginalName ? stem : ''}${n.numbered ? `${n.keepOriginalName ? '-' : ''}${number}` : ''}${n.suffix}`
    : `${stem}-converted`
  const result = `${base}.${extension}`
  if (!base.trim() || /[<>:"/\\|?*\x00-\x1f]/.test(base) || /[. ]$/.test(base) || /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(base) || result.length > 240) {
    throw new Error('El nombre resultante no es válido para Windows o supera los 240 caracteres. Revisa el prefijo y el sufijo.')
  }
  return result
}
