import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const vueFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? vueFiles(path.join(dir, entry.name)) : entry.name.endsWith('.vue') ? [path.join(dir, entry.name)] : [])
// One quoted string literal: capture 1 is the quote, capture 2 the text.
const quoted = (n) => `(['"\`])((?:\\\\.|(?!\\${n})[^\\\\])*)\\${n}`

test('every l(es, en) pair in Vue files has both texts', () => {
  const pair = new RegExp(`\\bl\\(\\s*${quoted(1)}\\s*,\\s*${quoted(3)}\\s*\\)`, 'g')
  let count = 0
  for (const file of vueFiles('src')) {
    for (const match of fs.readFileSync(file, 'utf8').matchAll(pair)) {
      count++
      assert.ok(match[2].trim() && match[4].trim(), `${file}: empty text in ${match[0]}`)
    }
  }
  assert.ok(count > 100, 'expected to find the l() pairs')
})

test('every locale.ts entry has Spanish and English text', () => {
  const source = fs.readFileSync('shared/locale.ts', 'utf8')
  const block = source.slice(source.indexOf('const english'), source.indexOf('export function t('))
  const entry = new RegExp(`^\\s*${quoted(1)}\\s*:\\s*${quoted(3)}\\s*,?\\s*$`, 'gm')
  const keys = new Set()
  for (const match of block.matchAll(entry)) {
    assert.ok(match[2].trim() && match[4].trim(), `empty translation for ${match[2]}`)
    assert.ok(!keys.has(match[2]), `duplicate key ${match[2]}`)
    keys.add(match[2])
  }
  const lines = block.split('\n').filter((line) => /^\s*['"].*['"]\s*:/.test(line)).length
  assert.equal(keys.size, lines, 'every entry line must parse')
})
