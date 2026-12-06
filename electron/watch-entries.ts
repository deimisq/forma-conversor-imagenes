import path from 'node:path'
import { validateSettings } from '../shared/advanced-settings.ts'
import type { ConversionSettings } from '../shared/advanced-settings.ts'
import type { WatchStatus } from './folder-watcher.ts'

export const maxWatchEntries = 10
// Settings are a snapshot taken when the entry is created (from a preset or the current settings);
// presetName is only a label, so deleting or editing the preset never changes a running watch.
export type WatchEntry = { id: string; source: string; output: string; presetName: string; settings: ConversionSettings; includeExisting: boolean; enabled: boolean }

export type WatchView = WatchEntry & { status: WatchStatus }

function within(root: string, candidate: string) {
  const relative = path.relative(root, candidate)
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
}
function absolute(value: unknown): value is string {
  return typeof value === 'string' && !value.includes('\0') && path.isAbsolute(value)
}

export function validateWatchEntries(value: unknown): WatchEntry[] {
  if (!Array.isArray(value) || value.length > maxWatchEntries) throw new Error('Puedes vigilar hasta 10 carpetas.')
  const entries = value.map((item): WatchEntry => {
    const entry = (item ?? {}) as Record<string, unknown>
    if (typeof entry.id !== 'string' || !entry.id || entry.id.length > 64 || !absolute(entry.source) || !absolute(entry.output)
      || typeof entry.presetName !== 'string' || entry.presetName.length > 60 || typeof entry.includeExisting !== 'boolean' || typeof entry.enabled !== 'boolean') throw new Error('Opciones de vigilancia inválidas.')
    if (within(entry.source, entry.output) || within(entry.output, entry.source)) throw new Error('Las carpetas vigilada y de destino deben estar separadas, sin contenerse entre sí.')
    return { id: entry.id, source: entry.source, output: entry.output, presetName: entry.presetName, settings: validateSettings(entry.settings), includeExisting: entry.includeExisting, enabled: entry.enabled }
  })
  if (new Set(entries.map(entry => entry.id)).size !== entries.length) throw new Error('Opciones de vigilancia inválidas.')
  for (const a of entries) for (const b of entries) {
    if (a === b) continue
    if (within(a.source, b.source) && within(b.source, a.source)) throw new Error('Esa carpeta ya está vigilada.')
    if (within(a.source, b.source)) throw new Error('Una carpeta vigilada no puede estar dentro de otra.')
    // An output inside another entry's source would feed converted files back into a second watcher.
    if (within(b.source, a.output)) throw new Error('El destino no puede estar dentro de otra carpeta vigilada.')
  }
  return entries
}

// Persisted value -> entry list. A single legacy watch ({ source, output | outputDir, ... }) becomes one entry.
export function migrateWatches(value: unknown, newId: () => string): WatchEntry[] {
  if (value === undefined || value === null) return []
  if (Array.isArray(value)) return validateWatchEntries(value)
  const old = value as Record<string, unknown>
  if (typeof old.source !== 'string') throw new Error('Opciones de vigilancia inválidas.')
  return validateWatchEntries([{ id: newId(), source: old.source, output: old.output ?? old.outputDir, presetName: '', settings: old.settings, includeExisting: old.includeExisting === true, enabled: old.enabled === true }])
}
