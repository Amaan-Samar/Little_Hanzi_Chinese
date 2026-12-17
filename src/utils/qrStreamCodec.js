// Shared codec for the QR stream share feature.
//
// Pipeline on the sender:
//   UTF-8 text -> gzip -> fixed-size source blocks -> LT fountain packets
//   -> self-describing frame -> base64url QR payload
//
// The receiver reverses the pipeline. Fountain packets are XOR combinations of
// a few source blocks. The sender emits a fresh, endless sequence of packets;
// the receiver only needs any slightly-more-than-K distinct packets, in any
// order, with arbitrary frame loss.
import { gzip, ungzip } from 'pako'

export const STREAM_MAGIC_0 = 0x4c // 'L'
export const STREAM_MAGIC_1 = 0x48 // 'H'
export const STREAM_VERSION = 1

export const MIN_BLOCK_SIZE = 200
export const MAX_BLOCK_SIZE = 600
export const DEFAULT_BLOCK_SIZE = 400
export const DEFAULT_PACKETS_PER_FRAME = 2
export const MAX_PACKETS_PER_FRAME = 4

export const MIN_QR_VERSION = 20
export const MAX_QR_VERSION = 30
export const QR_ERROR_CORRECTION = 'M'

const HEADER_BYTES = 17 // magic(2) ver(1) flags(1) session(4) total(4) K(2) blockSize(2) count(1)
const PACKET_HEADER_BYTES = 4 // seq(4)
const CRC_BYTES = 4

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

// ---------------------------------------------------------------------------
// Gzip compression
// ---------------------------------------------------------------------------

export const gzipCompress = (text) =>
  gzip(textEncoder.encode(String(text ?? '')))

export const gzipDecompress = (bytes) => {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  return textDecoder.decode(ungzip(input))
}

// ---------------------------------------------------------------------------
// Base64url (no padding) for QR byte-mode payloads
// ---------------------------------------------------------------------------

const B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

const B64_LOOKUP = (() => {
  const table = new Int16Array(128).fill(-1)
  for (let i = 0; i < B64_ALPHABET.length; i++) {
    table[B64_ALPHABET.charCodeAt(i)] = i
  }
  // Also accept standard base64 characters defensively.
  table['+'.charCodeAt(0)] = 62
  table['/'.charCodeAt(0)] = 63
  return table
})()

export const bytesToBase64Url = (bytes) => {
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let out = ''
  let i = 0
  for (; i + 2 < input.length; i += 3) {
    const n = (input[i] << 16) | (input[i + 1] << 8) | input[i + 2]
    out +=
      B64_ALPHABET[(n >>> 18) & 63] +
      B64_ALPHABET[(n >>> 12) & 63] +
      B64_ALPHABET[(n >>> 6) & 63] +
      B64_ALPHABET[n & 63]
  }
  const remaining = input.length - i
  if (remaining === 1) {
    const n = input[i] << 16
    out += B64_ALPHABET[(n >>> 18) & 63] + B64_ALPHABET[(n >>> 12) & 63]
  } else if (remaining === 2) {
    const n = (input[i] << 16) | (input[i + 1] << 8)
    out +=
      B64_ALPHABET[(n >>> 18) & 63] +
      B64_ALPHABET[(n >>> 12) & 63] +
      B64_ALPHABET[(n >>> 6) & 63]
  }
  return out
}

export const base64UrlToBytes = (text) => {
  let value = String(text || '')
  while (value.endsWith('=')) value = value.slice(0, -1)
  if (!value) return new Uint8Array(0)
  if (value.length % 4 === 1) {
    throw new Error('Invalid base64url payload.')
  }
  const out = new Uint8Array(Math.floor((value.length * 6) / 8))
  let buffer = 0
  let bits = 0
  let index = 0
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    const digit = code < 128 ? B64_LOOKUP[code] : -1
    if (digit < 0) throw new Error('Invalid base64url character.')
    buffer = ((buffer << 6) | digit) & 0xffffff
    bits += 6
    if (bits >= 8) {
      bits -= 8
      out[index++] = (buffer >>> bits) & 0xff
    }
  }
  return out.subarray(0, index)
}

// ---------------------------------------------------------------------------
// CRC32
// ---------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

export const crc32 = (bytes) => {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

// ---------------------------------------------------------------------------
// Fountain coding (LT-style sparse XOR packets, solved with GF(2) GE)
// ---------------------------------------------------------------------------

const hashSessionSeq = (sessionId, seq) => {
  let h = ((sessionId >>> 0) ^ 0x9e3779b9) >>> 0
  h = Math.imul(h ^ (seq >>> 0), 0x85ebca6b) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}

const mulberry32 = (seed) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const makeSessionId = () => {
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1)
    globalThis.crypto.getRandomValues(value)
    return (value[0] >>> 0) || 1
  }
  return ((Math.random() * 0x100000000) >>> 0) || 1
}

// Both sides derive the same source-block indices from the session ID and the
// packet sequence number, so a packet only needs to carry (seq, XOR payload).
export const fountainIndices = (sessionId, seq, blockCount) => {
  const k = Math.max(1, blockCount | 0)
  const rand = mulberry32(hashSessionSeq(sessionId, seq))
  if (k === 1) return [0]

  const maxDegree = Math.max(
    2,
    Math.min(k, Math.ceil(Math.log2(k)) + 3),
  )
  let degree = 2 + Math.floor(rand() * (maxDegree - 1))
  if (rand() < 0.04) degree = 1
  degree = Math.min(degree, k)

  const picked = []
  const used = new Set()
  while (picked.length < degree) {
    const index = Math.floor(rand() * k)
    if (used.has(index)) continue
    used.add(index)
    picked.push(index)
  }
  return picked
}

const xorInto = (target, source) => {
  for (let i = 0; i < target.length; i++) target[i] ^= source[i]
}

const readUint16 = (view, offset) => view.getUint16(offset, true)
const readUint32 = (view, offset) => view.getUint32(offset, true)

const writeUint16 = (view, offset, value) =>
  view.setUint16(offset, value, true)
const writeUint32 = (view, offset, value) =>
  view.setUint32(offset, value >>> 0, true)

export const frameByteLength = (packetCount, blockSize) =>
  HEADER_BYTES +
  packetCount * (PACKET_HEADER_BYTES + blockSize) +
  CRC_BYTES

export const buildFrameBytes = ({
  sessionId,
  totalLength,
  blockCount,
  blockSize,
  packets,
}) => {
  const packetCount = packets.length
  const bytes = new Uint8Array(frameByteLength(packetCount, blockSize))
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  bytes[0] = STREAM_MAGIC_0
  bytes[1] = STREAM_MAGIC_1
  bytes[2] = STREAM_VERSION
  bytes[3] = 0 // flags
  writeUint32(view, 4, sessionId)
  writeUint32(view, 8, totalLength)
  writeUint16(view, 12, blockCount)
  writeUint16(view, 14, blockSize)
  bytes[16] = packetCount

  let offset = HEADER_BYTES
  for (const packet of packets) {
    writeUint32(view, offset, packet.seq)
    offset += PACKET_HEADER_BYTES
    bytes.set(packet.payload, offset)
    offset += blockSize
  }
  writeUint32(view, offset, crc32(bytes.subarray(0, offset)))
  return bytes
}

export const parseFrameBytes = (input) => {
  if (!input) return null
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.length < HEADER_BYTES + PACKET_HEADER_BYTES + CRC_BYTES) {
    return null
  }
  if (bytes[0] !== STREAM_MAGIC_0 || bytes[1] !== STREAM_MAGIC_1) return null
  if (bytes[2] !== STREAM_VERSION) return null

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const sessionId = readUint32(view, 4)
  const totalLength = readUint32(view, 8)
  const blockCount = readUint16(view, 12)
  const blockSize = readUint16(view, 14)
  const packetCount = bytes[16]

  if (blockCount < 1) return null
  if (blockSize < MIN_BLOCK_SIZE || blockSize > MAX_BLOCK_SIZE) return null
  if (packetCount < 1 || packetCount > MAX_PACKETS_PER_FRAME) return null
  if (totalLength < 1 || totalLength > blockCount * blockSize) return null
  if (bytes.length !== frameByteLength(packetCount, blockSize)) return null

  const crcOffset = bytes.length - CRC_BYTES
  if (crc32(bytes.subarray(0, crcOffset)) !== readUint32(view, crcOffset)) {
    return null
  }

  const packets = []
  let offset = HEADER_BYTES
  for (let i = 0; i < packetCount; i++) {
    const seq = readUint32(view, offset)
    offset += PACKET_HEADER_BYTES
    const payload = bytes.slice(offset, offset + blockSize)
    offset += blockSize
    packets.push({ seq, payload })
  }

  return { sessionId, totalLength, blockCount, blockSize, packets }
}

export const frameToText = (frameOrBytes) => {
  if (frameOrBytes instanceof Uint8Array) {
    return bytesToBase64Url(frameOrBytes)
  }
  return bytesToBase64Url(frameOrBytes.bytes)
}

export const parseFrameText = (text) => {
  try {
    return parseFrameBytes(base64UrlToBytes(text))
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Sender encoder
// ---------------------------------------------------------------------------

const clamp = (value, min, max) =>
  Math.min(max, Math.max(min, Math.round(Number(value) || min)))

export class FountainEncoder {
  constructor(compressedBytes, options = {}) {
    const bytes =
      compressedBytes instanceof Uint8Array
        ? compressedBytes
        : new Uint8Array(compressedBytes)
    if (!bytes.length) throw new Error('Cannot encode empty data.')

    this.sessionId = (options.sessionId ?? makeSessionId()) >>> 0
    this.totalLength = bytes.length
    this.blockSize = clamp(
      options.blockSize ?? DEFAULT_BLOCK_SIZE,
      MIN_BLOCK_SIZE,
      MAX_BLOCK_SIZE,
    )
    this.packetsPerFrame = clamp(
      options.packetsPerFrame ?? DEFAULT_PACKETS_PER_FRAME,
      1,
      MAX_PACKETS_PER_FRAME,
    )
    this.blockCount = Math.max(1, Math.ceil(bytes.length / this.blockSize))
    if (this.blockCount > 0xffff) {
      throw new Error(
        'This text is too large for the QR stream. Try a shorter article.',
      )
    }

    this.blocks = Array.from(
      { length: this.blockCount },
      () => new Uint8Array(this.blockSize),
    )
    for (let i = 0; i < this.blockCount; i++) {
      const start = i * this.blockSize
      this.blocks[i].set(bytes.subarray(start, start + this.blockSize))
    }
  }

  encodePacket(seq) {
    const indices = fountainIndices(this.sessionId, seq, this.blockCount)
    const payload = new Uint8Array(this.blockSize)
    if (indices.length === 1) {
      payload.set(this.blocks[indices[0]])
      return payload
    }
    for (const index of indices) xorInto(payload, this.blocks[index])
    return payload
  }

  encodeFrame(startSeq) {
    const packets = []
    for (let i = 0; i < this.packetsPerFrame; i++) {
      const seq = (startSeq + i) >>> 0
      packets.push({ seq, payload: this.encodePacket(seq) })
    }
    const bytes = buildFrameBytes({
      sessionId: this.sessionId,
      totalLength: this.totalLength,
      blockCount: this.blockCount,
      blockSize: this.blockSize,
      packets,
    })
    return {
      sessionId: this.sessionId,
      totalLength: this.totalLength,
      blockCount: this.blockCount,
      blockSize: this.blockSize,
      bytes,
      text: bytesToBase64Url(bytes),
      packets,
      startSeq: startSeq >>> 0,
      endSeq: ((startSeq + this.packetsPerFrame) >>> 0),
    }
  }
}

export const createFountainEncoder = (compressedBytes, options) =>
  new FountainEncoder(compressedBytes, options)

// ---------------------------------------------------------------------------
// Receiver decoder
// ---------------------------------------------------------------------------

export class FountainDecoder {
  constructor(meta) {
    this.sessionId = (meta?.sessionId ?? 0) >>> 0
    this.totalLength = Number(meta?.totalLength) || 0
    this.blockCount = Number(meta?.blockCount) || 0
    this.blockSize = Number(meta?.blockSize) || 0

    if (
      this.blockCount < 1 ||
      this.blockSize < MIN_BLOCK_SIZE ||
      this.blockSize > MAX_BLOCK_SIZE ||
      this.totalLength < 1 ||
      this.totalLength > this.blockCount * this.blockSize
    ) {
      throw new Error('Invalid stream metadata.')
    }

    this.pivots = new Array(this.blockCount).fill(null)
    this.rank = 0
    this.seen = new Set()
    this.solvedBlocks = null
    this.recoveredBytes = null
  }

  get collected() {
    return this.seen.size
  }

  get progress() {
    return this.rank / this.blockCount
  }

  get complete() {
    return this.rank === this.blockCount
  }

  static fromFrame(frame) {
    return new FountainDecoder({
      sessionId: frame.sessionId,
      totalLength: frame.totalLength,
      blockCount: frame.blockCount,
      blockSize: frame.blockSize,
    })
  }

  matches(frame) {
    return (
      !!frame &&
      frame.sessionId === this.sessionId &&
      frame.totalLength === this.totalLength &&
      frame.blockCount === this.blockCount &&
      frame.blockSize === this.blockSize
    )
  }

  addPacket(seq, payload) {
    const base = {
      duplicate: false,
      added: false,
      invalid: false,
      rank: this.rank,
      blockCount: this.blockCount,
      complete: this.complete,
    }
    if (!Number.isInteger(seq) || seq < 0) return { ...base, invalid: true }
    if (!(payload instanceof Uint8Array) || payload.length !== this.blockSize) {
      return { ...base, invalid: true }
    }
    if (this.seen.has(seq)) return { ...base, duplicate: true }

    // Once solved, record new packets as seen but do not change the solution.
    this.seen.add(seq)
    if (this.complete) return { ...base }

    const wordCount = Math.ceil(this.blockCount / 32)
    const bits = new Uint32Array(wordCount)
    for (const index of fountainIndices(this.sessionId, seq, this.blockCount)) {
      bits[index >>> 5] |= 1 << (index & 31)
    }
    const data = payload.slice()

    let leading = -1
    for (let column = 0; column < this.blockCount; column++) {
      if (!(bits[column >>> 5] & (1 << (column & 31)))) continue
      const pivot = this.pivots[column]
      if (!pivot) {
        leading = column
        break
      }
      for (let word = 0; word < wordCount; word++) {
        bits[word] ^= pivot.bits[word]
      }
      xorInto(data, pivot.data)
    }

    if (leading < 0) {
      return { ...base, rank: this.rank, complete: this.complete }
    }

    this.pivots[leading] = { bits, data }
    this.rank++
    if (this.complete) this.solve()

    return {
      ...base,
      added: true,
      rank: this.rank,
      blockCount: this.blockCount,
      complete: this.complete,
    }
  }

  addFrame(frame) {
    const result = {
      accepted: false,
      foreign: false,
      mismatch: false,
      added: 0,
      duplicates: 0,
      invalid: 0,
      rank: this.rank,
      blockCount: this.blockCount,
      complete: this.complete,
    }
    if (!frame || !Array.isArray(frame.packets)) {
      return { ...result, mismatch: true }
    }
    if (frame.sessionId !== this.sessionId) {
      return { ...result, foreign: true }
    }
    if (!this.matches(frame)) return { ...result, mismatch: true }

    result.accepted = true
    for (const packet of frame.packets) {
      const outcome = this.addPacket(packet.seq, packet.payload)
      if (outcome.duplicate) result.duplicates++
      else if (outcome.added) result.added++
      else if (outcome.invalid) result.invalid++
    }
    result.rank = this.rank
    result.complete = this.complete
    return result
  }

  solve() {
    if (!this.complete) {
      this.solvedBlocks = null
      return false
    }
    const solved = new Array(this.blockCount)
    for (let column = this.blockCount - 1; column >= 0; column--) {
      const pivot = this.pivots[column]
      if (!pivot) {
        this.solvedBlocks = null
        return false
      }
      const data = pivot.data.slice()
      for (let word = 0; word < pivot.bits.length; word++) {
        let bits = pivot.bits[word]
        while (bits) {
          const lowest = bits & -bits
          const index = (word << 5) + 31 - Math.clz32(lowest)
          if (index > column) xorInto(data, solved[index])
          bits ^= lowest
        }
      }
      solved[column] = data
    }
    this.solvedBlocks = solved
    return true
  }

  recover() {
    if (this.recoveredBytes) return this.recoveredBytes
    if (!this.complete) return null
    if (!this.solvedBlocks && !this.solve()) return null

    const output = new Uint8Array(this.totalLength)
    let offset = 0
    for (let i = 0; i < this.blockCount && offset < this.totalLength; i++) {
      const block = this.solvedBlocks[i]
      const remaining = this.totalLength - offset
      const length = Math.min(this.blockSize, remaining)
      output.set(block.subarray(0, length), offset)
      offset += length
    }
    this.recoveredBytes = output
    return output
  }
}

// Convenience helper for tests and stateless rehydration: decode from a list
// of collected { seq, payload } packets and known metadata.
export const decodePackets = (meta, packets) => {
  const decoder = new FountainDecoder(meta)
  for (const packet of packets || []) {
    decoder.addPacket(packet.seq, packet.payload)
  }
  return {
    decoder,
    bytes: decoder.complete ? decoder.recover() : null,
  }
}
