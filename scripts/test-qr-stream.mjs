// End-to-end checks for the QR stream codec.
//
// Run with: node scripts/test-qr-stream.mjs
//
// The tests cover compression, framing, the fountain codec under 30% frame
// loss, duplicate/foreign packet handling, stateless re-decoding after a
// simulated refresh, and a real QR render -> ZXing decode round trip.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import QRCode from 'qrcode'
import {
  FountainDecoder,
  FountainEncoder,
  MAX_BLOCK_SIZE,
  MIN_BLOCK_SIZE,
  base64UrlToBytes,
  bytesToBase64Url,
  decodePackets,
  gzipCompress,
  gzipDecompress,
  parseFrameBytes,
  parseFrameText,
} from '../src/utils/qrStreamCodec.js'
import {
  createQrMatrix,
  selectQrConfig,
} from '../src/utils/qrStreamRender.js'
import {
  makeStreamPayload,
  parseStreamPayload,
} from '../src/utils/streamPayload.js'

const console = globalThis.console
const tests = []
let failures = 0

const test = async (name, fn) => {
  tests.push(name)
  try {
    const detail = await fn()
    console.log(`✓ ${name}${detail ? ` — ${detail}` : ''}`)
  } catch (err) {
    failures += 1
    console.error(`✗ ${name}`)
    console.error(err?.stack || err)
  }
}

const makeRng = (seed) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const shuffle = (items, rng) => {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const makeArticleText = (paragraphCount) => {
  const words = [
    '春风',
    '夏雨',
    '秋叶',
    '冬雪',
    '阅读',
    '汉字',
    '朋友',
    '城市',
    '清晨',
    '夜晚',
    '图书馆',
    '故事',
    '河流',
    '山谷',
    '灯光',
    '旅行',
  ]
  const paragraphs = []
  for (let i = 0; i < paragraphCount; i++) {
    const a = words[(i * 7) % words.length]
    const b = words[(i * 11 + 3) % words.length]
    const c = words[(i * 13 + 5) % words.length]
    paragraphs.push(
      `第${i + 1}段：${a}和${b}一起走进${c}。学习中文需要每天阅读，` +
        `把新的词语写进自己的故事里。第${i + 1}段记录了一个普通下午，` +
        `街边的树影慢慢移动，窗前的读者还在练习发音。`,
    )
  }
  return paragraphs.join('\n\n')
}

const articleText = makeArticleText(1800)
const articlePayload = makeStreamPayload({
  article: {
    title: 'A long article for the fountain stream',
    chineseContent: articleText,
    englishContent:
      'A long article for the fountain stream. ' +
      'This translation travels with the Chinese text. '.repeat(300),
    likedParagraphs: [1, 4, 9],
  },
  sharedBy: 'Stream tester',
  text: articleText,
  useArticle: true,
})
const articleJson = JSON.stringify(articlePayload)
const compressedArticle = gzipCompress(articleJson)

await test('gzip + UTF-8 round trip', () => {
  const source =
    '中文和 English travel together. 汉字学习 — emoji: 🀄📚\n\n' +
    'repeat '.repeat(2000)
  const compressed = gzipCompress(source)
  assert.equal(gzipDecompress(compressed), source)
  assert.ok(compressed.length < source.length)
  const ratio = (compressed.length / new TextEncoder().encode(source).length) * 100
  return `${(100 - ratio).toFixed(1)}% smaller`
})

await test('base64url round trip for every alignment', () => {
  const rng = makeRng(7)
  for (let length = 0; length <= 16; length++) {
    const bytes = new Uint8Array(length)
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(rng() * 256)
    assert.deepEqual(base64UrlToBytes(bytesToBase64Url(bytes)), bytes)
  }
  const large = new Uint8Array(4096)
  for (let i = 0; i < large.length; i++) large[i] = i & 255
  assert.deepEqual(base64UrlToBytes(bytesToBase64Url(large)), large)
  assert.throws(() => base64UrlToBytes('not*base64'))
})

await test('frame framing, CRC, and corruption rejection', () => {
  const encoder = new FountainEncoder(compressedArticle, {
    sessionId: 0x1234abcd,
    blockSize: 400,
    packetsPerFrame: 2,
  })
  const frame = encoder.encodeFrame(0)
  const parsed = parseFrameText(frame.text)
  assert.ok(parsed)
  assert.equal(parsed.sessionId, 0x1234abcd)
  assert.equal(parsed.totalLength, compressedArticle.length)
  assert.equal(parsed.blockCount, encoder.blockCount)
  assert.equal(parsed.blockSize, 400)
  assert.equal(parsed.packets.length, 2)
  for (let i = 0; i < parsed.packets.length; i++) {
    assert.deepEqual(parsed.packets[i].payload, frame.packets[i].payload)
    assert.equal(parsed.packets[i].seq, i)
  }

  const corrupted = frame.bytes.slice()
  corrupted[Math.floor(corrupted.length / 2)] ^= 0xff
  assert.equal(parseFrameBytes(corrupted), null)
  assert.equal(parseFrameText(`${frame.text.slice(0, -4)}!!!!`), null)
  assert.equal(parseFrameBytes(frame.bytes.subarray(0, 20)), null)
  assert.equal(parseFrameText('not a stream frame'), null)
  return `${frame.bytes.length} B / ${frame.text.length} QR chars`
})

await test('QR version selection stays within V20–V30 and byte capacity', () => {
  const cases = [
    { blockSize: 200, packetsPerFrame: 1 },
    { blockSize: 400, packetsPerFrame: 2 },
    { blockSize: 600, packetsPerFrame: 1 },
    { blockSize: 300, packetsPerFrame: 3 },
  ]
  const labels = []
  for (const options of cases) {
    const encoder = new FountainEncoder(compressedArticle, {
      sessionId: 42,
      ...options,
    })
    const frame = encoder.encodeFrame(0)
    const config = selectQrConfig(frame.text)
    assert.ok(config, `no QR config for ${JSON.stringify(options)}`)
    assert.ok(config.version >= 20 && config.version <= 30)
    assert.ok(config.errorCorrectionLevel === 'Q' || config.errorCorrectionLevel === 'M')
    QRCode.create(frame.text, {
      version: config.version,
      errorCorrectionLevel: config.errorCorrectionLevel,
    })
    labels.push(`${options.packetsPerFrame}×${options.blockSize}=V${config.version}-${config.errorCorrectionLevel}`)
  }
  return labels.join(', ')
})

const simulateStream = ({
  compressed,
  blockSize = 400,
  packetsPerFrame = 2,
  sessionId,
  lossRate,
  seed,
  shuffleFrames = true,
}) => {
  const rng = makeRng(seed)
  const encoder = new FountainEncoder(compressed, {
    sessionId,
    blockSize,
    packetsPerFrame,
  })
  const totalPackets = Math.max(40, Math.ceil(encoder.blockCount * 2.5))
  const frameCount = Math.ceil(totalPackets / packetsPerFrame)
  let frames = []
  for (let i = 0; i < frameCount; i++) {
    frames.push(encoder.encodeFrame(i * packetsPerFrame))
  }
  if (shuffleFrames) frames = shuffle(frames, rng)

  const foreignEncoder = new FountainEncoder(compressed, {
    sessionId: (sessionId ^ 0x5a5a5a5a) >>> 0,
    blockSize,
    packetsPerFrame,
  })

  let decoder = null
  let meta = null
  const packets = new Map()
  let droppedFrames = 0
  let acceptedFrames = 0
  let duplicateFrames = 0
  let foreignFrames = 0
  let injectedForeign = false
  let injectedDuplicate = false
  let firstAccepted = null

  for (const frame of frames) {
    if (rng() < lossRate) {
      droppedFrames += 1
      continue
    }
    if (!decoder) {
      decoder = FountainDecoder.fromFrame(frame)
      meta = {
        sessionId: frame.sessionId,
        totalLength: frame.totalLength,
        blockCount: frame.blockCount,
        blockSize: frame.blockSize,
      }
    }
    if (!injectedForeign) {
      const foreign = foreignEncoder.encodeFrame(0)
      const outcome = decoder.addFrame(foreign)
      assert.equal(outcome.foreign, true)
      assert.equal(outcome.accepted, false)
      foreignFrames += 1
      injectedForeign = true
    }
    if (!injectedDuplicate && firstAccepted) {
      const beforeRank = decoder.rank
      const beforeCollected = decoder.collected
      const outcome = decoder.addFrame(firstAccepted)
      assert.equal(outcome.duplicates > 0, true)
      assert.equal(decoder.rank, beforeRank)
      assert.equal(decoder.collected, beforeCollected)
      duplicateFrames += 1
      injectedDuplicate = true
    }
    const outcome = decoder.addFrame(frame)
    if (outcome.accepted) {
      acceptedFrames += 1
      if (!firstAccepted) firstAccepted = frame
      for (const packet of frame.packets) {
        if (!packets.has(packet.seq)) {
          packets.set(packet.seq, packet.payload.slice())
        }
      }
    }
    if (decoder.complete) break
  }

  assert.equal(decoder?.complete, true, 'fountain decoder did not complete')
  const recovered = decoder.recover()
  assert.deepEqual(recovered, compressed)
  assert.equal(gzipDecompress(recovered), gzipDecompress(compressed))

  // Simulated refresh: rebuild from stored packets only, in a new order.
  const statelessPackets = shuffle(
    Array.from(packets.entries()).map(([seq, payload]) => ({ seq, payload })),
    rng,
  )
  const stateless = decodePackets(meta, statelessPackets)
  assert.equal(stateless.decoder.complete, true)
  assert.deepEqual(stateless.bytes, compressed)

  return {
    blockCount: encoder.blockCount,
    droppedFrames,
    acceptedFrames,
    duplicateFrames,
    foreignFrames,
    collected: packets.size,
    overhead: packets.size / encoder.blockCount,
    qrTextChars: frames[0]?.text.length || 0,
  }
}

await test('fountain stream survives 30% frame loss (out of order)', () => {
  const results = []
  for (const seed of [11, 23, 37]) {
    const result = simulateStream({
      compressed: compressedArticle,
      blockSize: 400,
      packetsPerFrame: 2,
      sessionId: 0x0badf00d,
      lossRate: 0.3,
      seed,
    })
    results.push(result)
  }
  const overhead = results.reduce((sum, r) => sum + r.overhead, 0) / results.length
  assert.ok(overhead < 1.8, `overhead too high: ${overhead}`)
  const dropped = results.reduce((sum, r) => sum + r.droppedFrames, 0)
  const accepted = results.reduce((sum, r) => sum + r.acceptedFrames, 0)
  return `${results[0].blockCount} blocks, ~${overhead.toFixed(2)}× packets, ${dropped} dropped frames, ${accepted} used`
})

await test('large fountain stream (400+ blocks) survives 30% frame loss', () => {
  const rng = makeRng(99)
  let text = ''
  for (let i = 0; i < 80000; i++) {
    text += String.fromCharCode(0x4e00 + Math.floor(rng() * 20000))
  }
  const compressed = gzipCompress(text)
  const result = simulateStream({
    compressed,
    blockSize: 400,
    packetsPerFrame: 2,
    sessionId: 0x5eed1234,
    lossRate: 0.3,
    seed: 99,
  })
  assert.ok(result.blockCount >= 400)
  return `${result.blockCount} blocks, ${result.droppedFrames} dropped frames, ~${result.overhead.toFixed(2)}× packets`
})

await test('fountain stream handles small block counts and 30% loss', () => {
  const small = gzipCompress('A short shared text. '.repeat(80))
  const results = []
  for (const seed of [3, 5, 9, 13, 17]) {
    results.push(
      simulateStream({
        compressed: small,
        blockSize: MIN_BLOCK_SIZE,
        packetsPerFrame: 1,
        sessionId: 0xabc00000 + seed,
        lossRate: 0.3,
        seed,
      }),
    )
  }
  return results.map(r => `${r.blockCount} blocks @ ${r.overhead.toFixed(2)}×`).join(', ')
})

await test('stream payload parses article and plain text envelopes', () => {
  const parsedArticle = parseStreamPayload(articleJson)
  assert.equal(parsedArticle.kind, 'article')
  assert.equal(parsedArticle.article.chineseContent, articleText)
  assert.equal(parsedArticle.article.sharedBy, 'Stream tester')
  assert.equal(parsedArticle.article.part, 'full')
  assert.ok(parsedArticle.article.contentHash)

  const plain = makeStreamPayload({
    article: null,
    sharedBy: 'Friend',
    text: 'plain text payload',
    useArticle: false,
  })
  const parsedPlain = parseStreamPayload(JSON.stringify(plain))
  assert.equal(parsedPlain.kind, 'text')
  assert.equal(parsedPlain.text, 'plain text payload')

  const raw = parseStreamPayload('just some scanned text')
  assert.equal(raw.kind, 'text')
  assert.equal(raw.text, 'just some scanned text')
})

await test('real QR frame decodes with ZXing from shipped WASM', async () => {
  const { readBarcodesFromImageData, setZXingModuleOverrides } = await import(
    'zxing-wasm/reader'
  )
  const wasm = readFileSync(new URL('../public/vendor/zxing_reader.wasm', import.meta.url))
  setZXingModuleOverrides({ wasmBinary: wasm })

  const encoder = new FountainEncoder(compressedArticle, {
    sessionId: 0xfeedbeef,
    blockSize: 400,
    packetsPerFrame: 2,
  })
  const frame = encoder.encodeFrame(0)
  const config = selectQrConfig(frame.text)
  assert.ok(config)
  const matrix = createQrMatrix(frame.text, config)
  const margin = 4
  const scale = 5
  const size = (matrix.size + margin * 2) * scale
  const data = new Uint8ClampedArray(size * size * 4)
  data.fill(255)
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.data[y * matrix.size + x]) continue
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (x + margin) * scale + dx
          const py = (y + margin) * scale + dy
          const offset = (py * size + px) * 4
          data[offset] = 0
          data[offset + 1] = 0
          data[offset + 2] = 0
        }
      }
    }
  }
  const results = await readBarcodesFromImageData(
    { data, width: size, height: size, colorSpace: 'srgb' },
    { formats: ['QRCode'], tryHarder: true },
  )
  assert.ok(results.length > 0, 'ZXing found no QR code')
  assert.equal(results[0].text, frame.text)
  const parsed = parseFrameText(results[0].text)
  assert.ok(parsed)
  assert.equal(parsed.sessionId, 0xfeedbeef)
  return `V${config.version}-${config.errorCorrectionLevel}, ${size}px`
})

if (failures) {
  console.error(`\n${failures}/${tests.length} QR stream checks failed.`)
  globalThis.process.exitCode = 1
} else {
  console.log(`\nAll ${tests.length} QR stream checks passed.`)
  console.log(
    `Article fixture: ${new TextEncoder().encode(articleJson).length} B text -> ` +
      `${compressedArticle.length} B gzip (${(
        100 -
        (compressedArticle.length /
          new TextEncoder().encode(articleJson).length) *
          100
      ).toFixed(1)}% smaller), block sizes ${MIN_BLOCK_SIZE}-${MAX_BLOCK_SIZE} B.`,
  )
}
