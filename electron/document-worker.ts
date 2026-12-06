import { parentPort, workerData } from 'node:worker_threads'
import { convertDocuments, type DocumentFailure } from './documents.ts'
const flag = new Int32Array(workerData.cancel)
try {
  const failures: DocumentFailure[] = []
  const outputs = await convertDocuments(workerData.request, () => Atomics.load(flag, 0) !== 0, (done, total) => parentPort?.postMessage({ type: 'progress', done, total }), failures, file => parentPort?.postMessage({ type: 'output', file }))
  parentPort?.postMessage({ type: 'done', outputs, failures })
} catch (error) { parentPort?.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) }) }
