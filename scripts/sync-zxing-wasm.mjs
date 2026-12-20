// Copy the ZXing WASM decoder from the locked npm dependency into public/.
// The generated file is ignored by git so the repository stays source-only;
// it is recreated before every dev, build, and test run.
import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const source = require.resolve('zxing-wasm/reader/zxing_reader.wasm')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const destination = resolve(root, 'public/vendor/zxing_reader.wasm')

mkdirSync(dirname(destination), { recursive: true })
copyFileSync(source, destination)
console.log('Synced public/vendor/zxing_reader.wasm from zxing-wasm.')
