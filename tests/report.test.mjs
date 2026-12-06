import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { buildReportCsv, parseReportRows } from '../shared/report.ts'
import { launchPaths } from '../shared/launch.ts'

test('report CSV has BOM, escapes cells and computes savings', () => {
  const csv = buildReportCsv([
    { input: 'a,"b".png', output: 'o.webp', inputBytes: 1000, outputBytes: 250, status: 'done' },
    { input: 'c.png', inputBytes: 10, status: 'error', message: 'line1\nline2, =x' },
    { input: '=cmd', inputBytes: 0, status: 'cancelled' },
  ])
  assert.ok(csv.startsWith('﻿input,output,'))
  const lines = csv.slice(1).split('\r\n')
  assert.equal(lines[1], '"a,""b"".png",o.webp,1000,250,75,done,')
  assert.equal(lines[2], 'c.png,,10,,,error,"line1\nline2, =x"')
  assert.equal(lines[3], "'=cmd,,0,,,cancelled,")
})

test('report rows are validated', () => {
  assert.equal(parseReportRows([{ input: 'a', inputBytes: 1, status: 'done' }]).length, 1)
  for (const bad of [null, [{}], [{ input: 'a', inputBytes: -1, status: 'done' }], [{ input: 'a', inputBytes: 1, status: 'x' }], [{ input: 'a', inputBytes: 1, status: 'done', message: 5 }]]) assert.throws(() => parseReportRows(bad))
})

test('launch paths keep only existing absolute non-flag paths', () => {
  const abs = path.resolve('x.png')
  const got = launchPaths(['--flag', 'relative.png', abs, abs, path.resolve('missing.png')], (file) => file === abs)
  assert.deepEqual(got, [abs])
  const many = Array.from({ length: 500 }, (_, i) => path.resolve(`f${i}.png`))
  assert.equal(launchPaths(many, () => true).length, 200)
})
