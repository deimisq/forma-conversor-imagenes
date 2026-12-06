import fs from 'node:fs/promises'
import { Worker } from 'node:worker_threads'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateDocumentRequest, type DocumentFailure } from './documents.ts'
export async function runDocumentWorker(value: unknown, cancelled: () => boolean, progress: (done: number, total: number) => void): Promise<{ outputs: string[]; failures: DocumentFailure[] }> {
  const request = validateDocumentRequest(value)
  const cancel = new SharedArrayBuffer(4), flag = new Int32Array(cancel)
  // This is a separately built Node entry, not a browser Web Worker asset.
  const workerPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'document-worker.js')
  const worker = new Worker(workerPath, { workerData: { request, cancel }, resourceLimits: { maxOldGenerationSizeMb: 512 } })
  const written: string[] = []
  let killTimer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  // The flag stops the worker between steps; a single huge page render or JXL encode never checks it, so terminate after a grace period.
  const timer = setInterval(() => {
    if (!cancelled() || killTimer) return
    Atomics.store(flag, 0, 1)
    killTimer = setTimeout(() => { stopped = true; void worker.terminate() }, 3000)
  }, 50)
  try {
    return await new Promise((resolve, reject) => {
      let settled = false
      worker.on('message', message => {
        if (message.type === 'output') written.push(message.file)
        if (message.type === 'progress') progress(message.done, message.total)
        if (message.type === 'done') { settled = true; resolve({ outputs: message.outputs, failures: message.failures }) }
        if (message.type === 'error') { settled = true; reject(new Error(message.message)) }
      })
      worker.on('error', error => reject((error as NodeJS.ErrnoException).code === 'ERR_WORKER_OUT_OF_MEMORY' ? new Error('Out of memory / Memoria insuficiente') : error))
      worker.on('exit', code => { if (!settled) reject(new Error(stopped ? 'Cancelled / Cancelado' : `Document worker exited (${code})`)) })
    })
  } catch (error) {
    console.error('Document worker failed:', error)
    // A terminated worker cannot roll back itself; cancellation means no partial batch.
    if (stopped) await Promise.all(written.map(file => fs.rm(file, { force: true })))
    throw error
  }
  finally { clearInterval(timer); clearTimeout(killTimer); await worker.terminate() }
}
