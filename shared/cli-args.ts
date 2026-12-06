import type { OutputFormat } from './advanced-settings.ts'

export type CliArgs = {
  help: boolean
  inputs: string[]
  out: string
  format?: OutputFormat
  quality?: number
  preset?: string
  presetFile?: string
  recursive: boolean
}

// Usage errors carry their own English text; toolMessage would replace unknown messages with a generic one.
export class CliError extends Error {}

export const cliFormats: OutputFormat[] = ['webp', 'jpeg', 'png', 'avif', 'tiff', 'gif', 'heic']

export const cliUsage = `Usage:
  Forma.exe --convert <file|folder>... --out <dir> [options]

Options:
  --out <dir>             Output folder (required). Existing files are never overwritten.
  --format <name>         webp, jpeg, png, avif, tiff, gif or heic (heic needs the Windows HEVC extension; default: from preset, else webp).
  --quality <1-100>       Output quality (default: from preset, else 84).
  --preset "<name>"       Saved preset from the app, by name.
  --preset-file <file>    Preset JSON file exported by Forma (not with --preset).
  --recursive             Also convert images in subfolders of the given folders.
  --help                  Show this help.

Exit codes: 0 all converted, 1 some failed, 2 usage or validation error.
On Windows, Forma.exe is a GUI program: redirect or pipe the output (> log.txt, | more)
and use "start /wait" or PowerShell Start-Process -Wait -PassThru to read the exit code.
`

// Pure parser: throws Error(message) on any usage problem. `args` excludes the executable.
export function parseCliArgs(args: readonly string[]): CliArgs {
  const result: CliArgs = { help: false, inputs: [], out: '', recursive: false }
  let collecting = false
  let converting = false
  const value = (flag: string, index: number) => {
    const next = args[index + 1]
    if (next === undefined || next.startsWith('--')) throw new CliError(`Missing value for ${flag}.`)
    return next
  }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (arg === '--help' || arg === '-h') { result.help = true; continue }
    if (arg === '--convert') { converting = true; collecting = true; continue }
    if (!arg.startsWith('--')) {
      if (!collecting) throw new CliError(`Unexpected argument: ${arg}`)
      result.inputs.push(arg)
      continue
    }
    collecting = false
    if (arg === '--recursive') result.recursive = true
    else if (arg === '--out') result.out = value(arg, i++)
    else if (arg === '--preset') result.preset = value(arg, i++)
    else if (arg === '--preset-file') result.presetFile = value(arg, i++)
    else if (arg === '--format') {
      const format = value(arg, i++).toLowerCase()
      if (!cliFormats.includes(format as OutputFormat)) throw new CliError(`Unsupported format "${format}". Use ${cliFormats.join(', ')}.`)
      result.format = format as OutputFormat
    } else if (arg === '--quality') {
      const text = value(arg, i++)
      const quality = Number(text)
      if (!/^\d+$/.test(text) || quality < 1 || quality > 100) throw new CliError('Quality must be an integer between 1 and 100.')
      result.quality = quality
    } else throw new CliError(`Unknown option: ${arg}`)
  }
  if (result.help) return result
  if (!converting) throw new CliError('Missing --convert.')
  if (!result.inputs.length) throw new CliError('Give at least one file or folder after --convert.')
  if (!result.out) throw new CliError('Missing --out <dir>.')
  if (result.preset !== undefined && result.presetFile !== undefined) throw new CliError('Use either --preset or --preset-file, not both.')
  return result
}
