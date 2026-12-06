import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { parseCliArgs } from '../shared/cli-args.ts'
import { runCli } from '../electron/cli.ts'

test('parsea entradas, opciones y valores', () => {
  const args = parseCliArgs(['--convert', 'a.png', 'dir', '--out', 'o', '--format', 'JPEG', '--quality', '70', '--preset', 'Web', '--recursive'])
  assert.deepEqual(args, { help: false, inputs: ['a.png', 'dir'], out: 'o', format: 'jpeg', quality: 70, preset: 'Web', recursive: true })
  assert.equal(parseCliArgs(['--convert', 'a', '--out', 'o', '--preset-file', 'p.json']).presetFile, 'p.json')
})

test('--help no exige el resto de argumentos', () => {
  assert.equal(parseCliArgs(['--help']).help, true)
  assert.equal(parseCliArgs(['--convert', '-h']).help, true)
})

test('rechaza valores ausentes, opciones desconocidas y calidad fuera de rango', () => {
  assert.throws(() => parseCliArgs(['--convert', 'a', '--out']), /Missing value for --out/)
  assert.throws(() => parseCliArgs(['--convert', 'a', '--out', '--recursive']), /Missing value/)
  assert.throws(() => parseCliArgs(['--convert', 'a', '--out', 'o', '--wat']), /Unknown option: --wat/)
  assert.throws(() => parseCliArgs(['a', '--convert', 'b', '--out', 'o']), /Unexpected argument/)
  for (const quality of ['0', '101', '7.5', 'x', '-5']) assert.throws(() => parseCliArgs(['--convert', 'a', '--out', 'o', '--quality', quality]), /Quality|Missing value/)
  assert.throws(() => parseCliArgs(['--convert', 'a', '--out', 'o', '--format', 'bmp']), /Unsupported format/)
  assert.throws(() => parseCliArgs(['--out', 'o']), /Missing --convert/)
  assert.throws(() => parseCliArgs(['--convert', '--out', 'o']), /at least one/)
  assert.throws(() => parseCliArgs(['--convert', 'a']), /Missing --out/)
  assert.throws(() => parseCliArgs(['--convert', 'a', '--out', 'o', '--preset', 'x', '--preset-file', 'y']), /not both/)
})

test('convierte sin sobrescribir y devuelve los códigos de salida', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-cli-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }).catch(() => {}))
  const input = path.join(dir, 'in')
  await fs.mkdir(path.join(input, 'sub'), { recursive: true })
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#f00' } }).png().toBuffer()
  await fs.writeFile(path.join(input, 'a.png'), png)
  await fs.writeFile(path.join(input, 'sub', 'b.png'), png)
  await fs.writeFile(path.join(input, 'broken.png'), 'no es una imagen')
  const out = path.join(dir, 'out')
  const run = async (...argv) => {
    const lines = { out: [], err: [] }
    const code = await runCli(argv, { userData: dir, language: 'en', out: line => lines.out.push(line), err: line => lines.err.push(line) })
    return { code, ...lines }
  }
  const first = await run('--convert', input, '--out', out, '--format', 'jpeg', '--quality', '60')
  assert.equal(first.code, 1)
  assert.deepEqual((await fs.readdir(out)).sort(), ['a-converted.jpg'])
  assert.ok(first.err.some(line => line.includes('broken.png')))
  await fs.rm(path.join(input, 'broken.png'))
  const second = await run('--convert', input, '--out', out, '--format', 'jpeg', '--recursive')
  assert.equal(second.code, 0)
  assert.equal((await fs.readdir(out)).length, 3)
  assert.equal((await run('--convert', input, '--out', out, '--quality', '0')).code, 2)
  assert.equal((await run('--convert', input, '--out', out, '--preset', 'nope')).code, 2)
  assert.equal((await run('--help')).code, 0)
})
