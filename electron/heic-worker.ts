import { parentPort, workerData } from 'node:worker_threads'
import { decodeHeic } from './heic.ts'

void decodeHeic(workerData.input as string).then(data => parentPort?.postMessage({ data }), error => parentPort?.postMessage({ error: error instanceof Error ? error.message : 'HEIC decoding failed / Falló la decodificación HEIC' }))
