import fs from 'node:fs/promises'
import path from 'node:path'
import { toolMessage } from '../shared/tool-errors.ts'
import type { Language } from '../shared/locale'
import { createOutputEncoder, dedupeFiles, destinationDirectory, plannedOutputs, writeNamedOutput } from './conversion.ts'
import type { ConversionOptions } from './conversion.ts'
import { assertHeicAvailable, stopHeicProcess } from './heic-output.ts'

// Shared by the GUI (IPC progress) and the headless CLI (stdout progress).
export async function convertBatch(options: ConversionOptions, cancelled: () => boolean, env: { send: (payload: Record<string, unknown>) => void; defaultOutputDir: string; language: Language }) {
  const sendProgress = env.send
  await assertHeicAvailable(options)
  // Keep missing inputs in the batch so Sharp reports an error for each one.
  const { files, sequence } = dedupeFiles(options.files, options.sequence)
  const outputDir = options.outputDir || env.defaultOutputDir
  await fs.mkdir(outputDir, { recursive: true })
  let nextIndex = 0
  let completed = 0
  const totals = { total: files.length, completed: 0, failed: 0, cancelled: false, outputDir, inputBytes: 0, outputBytes: 0 }
  sendProgress({ type: 'start', ...totals })

  const worker = async () => {
    while (true) {
      if (cancelled()) return
      const index = nextIndex++
      if (index >= files.length) return
      const input = files[index]
      sendProgress({ type: 'file', input, status: 'converting' })
      const outputs: string[] = []
      try {
        const directory = destinationDirectory(outputDir, input, options.sourceRoots[input] || path.dirname(input), options.preserveFolders)
        await fs.mkdir(directory, { recursive: true })
        // One file per selected format; any failure rolls back this input's other outputs.
        const result = { size: 0 }
        for (const planned of await plannedOutputs(input, options, sequence?.[index] ?? index)) {
          outputs.push(await writeNamedOutput(await createOutputEncoder(input, planned.settings), directory, planned.filename))
          result.size += (await fs.stat(outputs[outputs.length - 1])).size
        }
        // The input may vanish after a successful write; that must not discard the output.
        const inputSize = (await fs.stat(input).catch(() => undefined))?.size ?? 0
        totals.inputBytes += inputSize
        totals.outputBytes += result.size
        completed++
        totals.completed = completed
        sendProgress({ type: 'file', input, output: outputs[0], outputs, outputSize: result.size, status: 'done' })
      } catch (error) {
        for (const output of outputs) await fs.unlink(output).catch(() => {})
        totals.failed++
        sendProgress({ type: 'file', input, status: 'error', message: toolMessage(error, env.language) })
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker))
  totals.cancelled = cancelled()
  if (totals.cancelled) stopHeicProcess()
  sendProgress({ type: 'finish', ...totals })
  return totals
}
