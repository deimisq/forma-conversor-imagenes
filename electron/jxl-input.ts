import { Worker } from 'node:worker_threads'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The WASM decoder exposes no dimensions-only API. The pixel limit is checked
// after decoding; the byte/time/heap limits are not a total native-memory cap.
export const decodeJxlInput = (input: string) => decodeInWorker('jxl-worker', input, 30000, 'JPEG XL decoding timed out / La decodificación JPEG XL agotó el tiempo', 'JPEG XL decoding failed / Falló la decodificación JPEG XL')
// Shared by every worker-based decoder (JPEG XL, HEIC); the bilingual messages are passed in so each stays a known error.
export async function decodeInWorker(name: string, input: string, timeoutMs: number, timedOut: string, failed: string): Promise<Buffer> {
  const source = import.meta.url.endsWith('.ts')
  const worker = new Worker(path.join(path.dirname(fileURLToPath(import.meta.url)), source ? `${name}.ts` : `${name}.js`), { workerData: { input }, resourceLimits: { maxOldGenerationSizeMb: 256 } })
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise((resolve, reject) => {
      let settled = false
      timeout = setTimeout(() => reject(new Error(timedOut)), timeoutMs)
      worker.on('message', message => { settled = true; if (message.error) reject(new Error(message.error)); else resolve(Buffer.from(message.data)) })
      worker.on('error', () => reject(new Error(failed)))
      worker.on('exit', () => { if (!settled) reject(new Error(failed)) })
    })
  } finally { clearTimeout(timeout); await worker.terminate() }
}
