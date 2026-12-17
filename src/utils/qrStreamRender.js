import QRCode from 'qrcode'
import {
  MIN_QR_VERSION,
  MAX_QR_VERSION,
} from './qrStreamCodec.js'

export const QR_QUIET_ZONE = 4

// Force byte mode for every frame payload as required by the stream format.
// The flatter capacity makes version selection predictable and keeps the QR
// scanners on the simplest decode path.
const byteModeSegments = (text) => [{ data: text, mode: 'byte' }]

/**
 * Pick the smallest QR version from V20-V30 that holds the payload. At each
 * version the stronger Q error correction is preferred, falling back to M.
 */
export const selectQrConfig = (text) => {
  if (!text) return null
  for (let version = MIN_QR_VERSION; version <= MAX_QR_VERSION; version++) {
    for (const errorCorrectionLevel of ['Q', 'M']) {
      try {
        QRCode.create(byteModeSegments(text), {
          version,
          errorCorrectionLevel,
        })
        return { version, errorCorrectionLevel }
      } catch {
        // Try the next level / version.
      }
    }
  }
  return null
}

export const qrConfigLabel = (config) =>
  config ? `V${config.version}-${config.errorCorrectionLevel}` : '—'

export const createQrMatrix = (text, config) => {
  const qr = QRCode.create(byteModeSegments(text), {
    version: config.version,
    errorCorrectionLevel: config.errorCorrectionLevel,
  })
  return { size: qr.modules.size, data: qr.modules.data }
}

let scratchCanvas = null
let scratchImageData = null
let scratchSize = 0

const ensureScratch = (total) => {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas')
    scratchImageData = null
  }
  if (scratchSize !== total) {
    scratchCanvas.width = total
    scratchCanvas.height = total
    scratchImageData = null
    scratchSize = total
  }
  if (!scratchImageData) {
    const ctx = scratchCanvas.getContext('2d')
    scratchImageData = ctx.createImageData(total, total)
  }
  return scratchImageData
}

/**
 * Draw a QR matrix to a canvas at an integer module scale. The matrix is
 * built once on a tiny canvas and then blitted with smoothing disabled, which
 * keeps 30 FPS playback cheap even for V30 codes.
 */
export const drawQrMatrix = (
  canvas,
  matrix,
  {
    pixelSize = 900,
    margin = QR_QUIET_ZONE,
    dark = [17, 24, 39],
    light = [255, 255, 255],
  } = {},
) => {
  if (!canvas || !matrix) return
  const totalModules = matrix.size + margin * 2
  const scale = Math.max(1, Math.floor(pixelSize / totalModules))
  const pixels = totalModules * scale
  if (canvas.width !== pixels) canvas.width = pixels
  if (canvas.height !== pixels) canvas.height = pixels

  const image = ensureScratch(totalModules)
  const data = image.data
  // Fill with the light background (including the quiet zone).
  for (let i = 0; i < data.length; i += 4) {
    data[i] = light[0]
    data[i + 1] = light[1]
    data[i + 2] = light[2]
    data[i + 3] = 255
  }
  const size = matrix.size
  for (let y = 0; y < size; y++) {
    const row = y * size
    for (let x = 0; x < size; x++) {
      if (!matrix.data[row + x]) continue
      const target = ((y + margin) * totalModules + (x + margin)) * 4
      data[target] = dark[0]
      data[target + 1] = dark[1]
      data[target + 2] = dark[2]
      data[target + 3] = 255
    }
  }
  scratchCanvas.getContext('2d').putImageData(image, 0, 0)

  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(scratchCanvas, 0, 0, pixels, pixels)
}

export const renderQrToCanvas = (canvas, text, config, options) =>
  drawQrMatrix(canvas, createQrMatrix(text, config), options)
