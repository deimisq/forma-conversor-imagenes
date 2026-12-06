import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { defaultSettings } from '../shared/advanced-settings.ts'
import { maxWatchEntries, migrateWatches, validateWatchEntries } from '../electron/watch-entries.ts'
import { createWatchStore } from '../electron/settings-store.ts'

const root = path.resolve(os.tmpdir(), 'forma-watch-entries')
const entry = (name, extra = {}) => ({ id: name, source: path.join(root, name), output: path.join(root, `${name}-out`), presetName: '', settings: defaultSettings(), includeExisting: false, enabled: false, ...extra })

test('acepta una lista válida y rechaza más de 10 entradas', () => {
  assert.equal(validateWatchEntries([entry('a'), entry('b')]).length, 2)
  assert.throws(() => validateWatchEntries(Array.from({ length: maxWatchEntries + 1 }, (_, i) => entry(`f${i}`))), /hasta 10/)
})

test('rechaza rutas relativas, origen igual a destino, anidados y duplicados', () => {
  assert.throws(() => validateWatchEntries([entry('a', { source: 'relativa' })]), /inválidas/)
  assert.throws(() => validateWatchEntries([entry('a', { output: path.join(root, 'a') })]), /separadas/)
  assert.throws(() => validateWatchEntries([entry('a', { output: path.join(root, 'a', 'out') })]), /separadas/)
  assert.throws(() => validateWatchEntries([entry('a', { source: path.join(root, 'a', 'in'), output: root })]), /separadas/)
  assert.throws(() => validateWatchEntries([entry('a'), entry('b', { source: path.join(root, 'a') })]), /ya está vigilada/)
  assert.throws(() => validateWatchEntries([entry('a'), entry('b', { source: path.join(root, 'a', 'sub') })]), /dentro de otra/)
  assert.throws(() => validateWatchEntries([entry('b', { source: path.join(root, 'a', 'sub') }), entry('a')]), /dentro de otra/)
  assert.throws(() => validateWatchEntries([entry('a'), entry('b', { output: path.join(root, 'a', 'x') })]), /otra carpeta vigilada/)
  assert.throws(() => validateWatchEntries([entry('a'), entry('a', { source: path.join(root, 'c') })]), /inválidas/)
  assert.throws(() => validateWatchEntries([entry('a', { settings: { format: 'bmp' } })]))
})

test('migra una vigilancia única antigua a una lista de una entrada', () => {
  assert.deepEqual(migrateWatches(undefined, () => 'x'), [])
  const [migrated] = migrateWatches({ source: path.join(root, 'old'), outputDir: path.join(root, 'old-out'), settings: defaultSettings(), includeExisting: true }, () => 'new-id')
  assert.equal(migrated.id, 'new-id')
  assert.equal(migrated.output, path.join(root, 'old-out'))
  assert.equal(migrated.includeExisting, true)
  assert.equal(migrated.enabled, false)
  assert.throws(() => migrateWatches('texto', () => 'x'), /inválidas/)
})

test('el almacén guarda, recarga y migra el formato antiguo', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-watch-store-'))
  t.after(() => fs.rm(dir, { recursive: true, force: true }))
  const store = createWatchStore(path.join(dir, 'w.json'))
  assert.deepEqual(await store.load(), [])
  await store.save([entry('a')])
  assert.equal((await store.load())[0].id, 'a')
  await assert.rejects(store.save([entry('a'), entry('a')]), /inválidas/)
  assert.equal((await store.load()).length, 1)
  await fs.writeFile(path.join(dir, 'old.json'), JSON.stringify({ source: path.join(root, 'old'), output: path.join(root, 'o'), settings: defaultSettings() }))
  assert.equal((await createWatchStore(path.join(dir, 'old.json')).load()).length, 1)
})
