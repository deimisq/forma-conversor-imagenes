// Pure helpers for the JSON-lines protocol spoken with resources/heic-encode.ps1 (no Node or Electron APIs).
export type HeicJob = { id: number; input: string; output: string; quality: number }
export type HeicResult = { id: number | null; ok: boolean; error: string }
export type HeicProbe = { available: boolean; reason: string }

// One job per line. Non-ASCII is escaped because Windows PowerShell must not depend on the console code page.
export function encodeJob(job: HeicJob): string {
  return JSON.stringify(job).replace(/[\u007f-\uffff]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`) + '\n'
}

export function parseResult(line: string): HeicResult | undefined {
  try {
    const value = JSON.parse(line.replace(/^\uFEFF/, '').trim())
    if (!value || typeof value !== 'object' || typeof value.ok !== 'boolean') return undefined
    return { id: Number.isSafeInteger(value.id) ? value.id : null, ok: value.ok, error: typeof value.error === 'string' ? value.error : '' }
  } catch { return undefined }
}

export function parseProbe(text: string): HeicProbe {
  try {
    const value = JSON.parse(text.replace(/^\uFEFF/, '').trim())
    if (value && typeof value.available === 'boolean') return { available: value.available, reason: typeof value.reason === 'string' ? value.reason : '' }
  } catch { /* falls through */ }
  return { available: false, reason: 'Unreadable probe output' }
}

// Chunks of stdout arrive split anywhere; returns the complete lines seen so far and keeps the remainder.
export function createLineSplitter() {
  let rest = ''
  return (chunk: string): string[] => {
    const lines = (rest + chunk).split(/\r?\n/)
    rest = lines.pop() ?? ''
    return lines.filter(line => line.trim())
  }
}
