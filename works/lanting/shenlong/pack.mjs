import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
const file = name => new URL(name, import.meta.url)
const input = process.argv.includes('--unpack') ? 'ink.bin' : 'ink.json'
const data = readFileSync(file(input))
if (input === 'ink.bin') {
  writeFileSync(file('ink.json'), gunzipSync(data), {flag:'wx'})
} else {
  const packed = gzipSync(data, {level: 6})
  assert(gunzipSync(packed).equals(data))
  writeFileSync(file('ink.bin'), packed)
  console.log(data.length, packed.length)
}
