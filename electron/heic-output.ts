import { execFile, spawn } from 'node:child_process'
import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ConversionSettings } from '../shared/advanced-settings.ts'
import { createLineSplitter, encodeJob, parseProbe, parseResult } from './heic-protocol.ts'
import type { HeicProbe, HeicResult } from './heic-protocol.ts'

// HEIC output uses the Windows built-in HEIF encoder through a bundled PowerShell script; no HEVC encoder ships with Forma.
const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
const powershellArgs = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File']
const jobTimeout = 60_000
const idleTimeout = 20_000
const processDied = 'HEIC process ended'

function scriptPath(): string | undefined {
  // Packaged: extraResources copies it next to app.asar. Development: the repository folder.
  const candidates = [path.join(process.resourcesPath ?? '', 'heic-encode.ps1'), path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'resources', 'heic-encode.ps1')]
  return candidates.find(file => existsSync(file))
}

let cached: Promise<HeicProbe> | undefined
// Cached; pass force to look again (the user may have just installed the extension).
export function probeHeicOutput(force = false): Promise<HeicProbe> {
  if (force) cached = undefined
  return cached ??= new Promise<HeicProbe>(resolve => {
    const script = scriptPath()
    if (process.platform !== 'win32') return resolve({ available: false, reason: 'HEIC output needs Windows' })
    if (!script) return resolve({ available: false, reason: 'heic-encode.ps1 not found' })
    execFile(powershell, [...powershellArgs, script, '-Probe'], { windowsHide: true, timeout: 30_000, maxBuffer: 65536 }, (error, stdout) => {
      resolve(error ? { available: false, reason: 'Probe failed' } : parseProbe(stdout))
    })
  })
}

// Rejects with the Spanish message that toolMessage translates; used before any HEIC work starts.
export async function assertHeicAvailable(settings: Pick<ConversionSettings, 'format' | 'outputs'>, probe: () => Promise<HeicProbe> = probeHeicOutput) {
  if (settings.format !== 'heic' && !settings.outputs.includes('heic')) return
  if (!(await probe()).available) throw new Error('HEIC requiere la extensión HEVC de Microsoft Store.')
}

type Pending = { resolve: (result: HeicResult) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }
let child: ChildProcessWithoutNullStreams | undefined
let idleTimer: ReturnType<typeof setTimeout> | undefined
let nextId = 1
let queue: Promise<unknown> = Promise.resolve()
const pending = new Map<number, Pending>()

function failAll(error: Error) {
  for (const job of pending.values()) { clearTimeout(job.timer); job.reject(error) }
  pending.clear()
}

// Kills the process (cancel, quit, hung job). Jobs still waiting for it fail.
export function stopHeicProcess() {
  clearTimeout(idleTimer)
  const running = child
  child = undefined
  running?.kill()
  failAll(new Error(processDied))
}

function ensureProcess(): ChildProcessWithoutNullStreams {
  if (child) return child
  const script = scriptPath()
  if (!script) throw new Error('HEIC requiere la extensión HEVC de Microsoft Store.')
  const started = spawn(powershell, [...powershellArgs, script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
  const split = createLineSplitter()
  started.stdout.setEncoding('utf8')
  started.stdout.on('data', (chunk: string) => {
    for (const line of split(chunk)) {
      const result = parseResult(line)
      const job = result?.id != null ? pending.get(result.id) : undefined
      if (result && job) { clearTimeout(job.timer); pending.delete(result.id!); job.resolve(result) }
    }
  })
  started.stderr.resume()
  started.stdin.on('error', () => {})
  const ended = () => { if (child === started) { child = undefined; failAll(new Error(processDied)) } }
  started.on('error', ended)
  started.on('exit', ended)
  child = started
  return started
}

function runJob(input: string, output: string, quality: number): Promise<HeicResult> {
  return new Promise((resolve, reject) => {
    const id = nextId++
    const timer = setTimeout(() => { pending.delete(id); stopHeicProcess(); reject(new Error('La codificación HEIC superó el tiempo máximo.')) }, jobTimeout)
    pending.set(id, { resolve, reject, timer })
    try { ensureProcess().stdin.write(encodeJob({ id, input, output, quality })) }
    catch (error) { clearTimeout(timer); pending.delete(id); reject(error as Error) }
  })
}

async function runWithRestart(input: string, output: string, quality: number): Promise<HeicResult> {
  try { return await runJob(input, output, quality) }
  catch (error) {
    if ((error as Error).message !== processDied) throw error
    // A crashed process is replaced once; a second failure fails the job.
    try { return await runJob(input, output, quality) }
    catch (retry) { throw (retry as Error).message === processDied ? new Error('No se pudo codificar HEIC. Comprueba que la extensión HEVC de Microsoft Store esté instalada.') : retry }
  }
}

// Encodes a PNG (already processed by sharp) to HEIC. Temp files live in their own folder and are always removed.
export async function encodeHeic(png: Buffer, quality: number): Promise<Buffer> {
  const run = queue.then(async () => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-heic-'))
    try {
      const input = path.join(directory, 'in.png')
      const output = path.join(directory, 'out.heic')
      await fs.writeFile(input, png)
      const result = await runWithRestart(input, output, quality / 100)
      if (!result.ok) { console.error('HEIC encode failed:', result.error); throw new Error('No se pudo codificar HEIC. Comprueba que la extensión HEVC de Microsoft Store esté instalada.') }
      return await fs.readFile(output)
    } finally {
      await fs.rm(directory, { recursive: true, force: true }).catch(() => {})
      clearTimeout(idleTimer)
      idleTimer = setTimeout(stopHeicProcess, idleTimeout)
      idleTimer.unref()
    }
  })
  queue = run.catch(() => {})
  return run
}
