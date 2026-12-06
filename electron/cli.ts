import fs from 'node:fs/promises'
import path from 'node:path'
import { defaultSettings, validateSettings } from '../shared/advanced-settings.ts'
import type { ConversionSettings } from '../shared/advanced-settings.ts'
import { CliError, cliUsage, parseCliArgs } from '../shared/cli-args.ts'
import type { Language } from '../shared/locale'
import { toolMessage } from '../shared/tool-errors.ts'
import { convertBatch } from './batch.ts'
import { validateConversionOptions } from './conversion.ts'
import { collectImageEntries } from './files.ts'
import { createSettingsStore } from './settings-store.ts'

// Same cap as the GUI inspection (main.ts maxInspectedFiles).
const maxInputs = 5000

async function loadPreset(args: { preset?: string; presetFile?: string }, userData: string): Promise<ConversionSettings> {
  if (args.presetFile !== undefined) {
    const file = path.resolve(args.presetFile)
    if ((await fs.stat(file)).size > 1024 * 1024) throw new CliError('Preset files support up to 1 MB.')
    const data = JSON.parse(await fs.readFile(file, 'utf8'))
    if (data?.version !== 1 || typeof data.name !== 'string') throw new CliError('Invalid preset file.')
    return validateSettings(data.settings)
  }
  const wanted = args.preset!.trim().toLocaleLowerCase('es')
  const saved = await createSettingsStore(path.join(userData, 'tools-settings.json')).load()
  const preset = saved.presets.find(item => item.name.trim().toLocaleLowerCase('es') === wanted)
  if (!preset) throw new CliError(`Preset "${args.preset}" not found. Saved presets: ${saved.presets.map(item => item.name).join(', ') || '(none)'}.`)
  return preset.settings
}

// Headless entry point: returns the process exit code (0 ok, 1 some failed, 2 usage/validation).
export async function runCli(argv: readonly string[], env: { userData: string; language: Language; out: (line: string) => void; err: (line: string) => void }): Promise<number> {
  const message = (error: unknown) => error instanceof CliError ? error.message : toolMessage(error, env.language)
  let args
  try { args = parseCliArgs(argv) }
  catch (error) { env.err(`${message(error)}\nRun with --help for usage.`); return 2 }
  if (args.help) { env.out(cliUsage); return 0 }
  try {
    const settings = args.preset !== undefined || args.presetFile !== undefined ? await loadPreset(args, env.userData) : defaultSettings()
    if (args.format) settings.format = args.format
    if (args.quality !== undefined) settings.quality = args.quality

    let failedInputs = 0
    const reported = (file: string, error: unknown) => { failedInputs++; env.err(`ERROR ${file}: ${message(error)}`) }
    // collectImageEntries always descends into folders, so without --recursive pass each folder's own files instead.
    const inputs: string[] = []
    for (const input of args.inputs.map(item => path.resolve(item))) {
      try {
        if (args.recursive || !(await fs.stat(input)).isDirectory()) inputs.push(input)
        else for (const entry of await fs.readdir(input, { withFileTypes: true })) if (entry.isFile()) inputs.push(path.join(input, entry.name))
      } catch (error) { reported(input, error) }
    }
    const entries = await collectImageEntries(inputs, { limit: maxInputs, onError: reported, onLimit: () => env.err(`WARNING: only the first ${maxInputs} images are converted.`) })
    if (!entries.length) { env.err('No supported images found.'); return failedInputs ? 1 : 2 }
    const options = validateConversionOptions({ ...settings, files: entries.map(entry => entry.path), outputDir: path.resolve(args.out), sourceRoots: Object.fromEntries(entries.map(entry => [entry.path, entry.sourceRoot])) })

    let done = 0
    const totals = await convertBatch(options, () => false, {
      language: env.language,
      defaultOutputDir: options.outputDir,
      send: payload => {
        if (payload.type === 'start') env.out(`Converting ${payload.total} image(s) to ${payload.outputDir}`)
        else if (payload.type === 'file' && payload.status === 'done') env.out(`[${++done}/${options.files.length}] ${payload.input} -> ${(payload.outputs as string[]).join(', ')}`)
        else if (payload.type === 'file' && payload.status === 'error') env.err(`ERROR ${payload.input}: ${payload.message}`)
      },
    })
    env.out(`Done: ${totals.completed} converted, ${totals.failed} failed.`)
    return totals.failed || failedInputs ? 1 : 0
  } catch (error) { env.err(message(error)); return 2 }
}
