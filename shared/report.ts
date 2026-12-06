export type ReportRow = { input: string; output?: string; inputBytes: number; outputBytes?: number; status: 'done' | 'error' | 'cancelled' | 'queued' | 'converting'; message?: string }

const maxRows = 20000
const statuses = new Set(['done', 'error', 'cancelled', 'queued', 'converting'])

export function parseReportRows(value: unknown): ReportRow[] {
  if (!Array.isArray(value) || value.length > maxRows) throw new Error('Informe inválido.')
  return value.map((row) => {
    const r = row as Record<string, unknown>
    const text = (v: unknown) => v === undefined || typeof v === 'string' && v.length < 4096
    const bytes = (v: unknown) => v === undefined || typeof v === 'number' && Number.isFinite(v) && v >= 0
    if (!r || typeof r.input !== 'string' || !r.input || !text(r.output) || !text(r.message) || !bytes(r.outputBytes) || !bytes(r.inputBytes) || r.inputBytes === undefined || typeof r.status !== 'string' || !statuses.has(r.status)) throw new Error('Informe inválido.')
    return { input: r.input, output: r.output as string | undefined, inputBytes: r.inputBytes as number, outputBytes: r.outputBytes as number | undefined, status: r.status as ReportRow['status'], message: r.message as string | undefined }
  })
}

// Text cells starting with = + - @ are prefixed with ' so spreadsheets do not run them as formulas.
const text = (value?: string) => {
  const safe = value && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value ?? ''
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function buildReportCsv(rows: readonly ReportRow[]): string {
  const lines = ['input,output,input_bytes,output_bytes,savings_percent,status,error']
  for (const row of rows) {
    const savings = row.status === 'done' && row.inputBytes > 0 && row.outputBytes !== undefined ? Math.round((1 - row.outputBytes / row.inputBytes) * 1000) / 10 : ''
    lines.push([text(row.input), text(row.output), row.inputBytes, row.outputBytes ?? '', savings, row.status, text(row.message)].join(','))
  }
  return '﻿' + lines.join('\r\n') + '\r\n'
}
