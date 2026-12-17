<template>
  <div class="stream-sender">
    <div class="sender-config">
      <div class="field">
        <div class="field-head">
          <label class="field-label" for="stream-text">Text to send</label>
          <span v-if="usingArticle" class="article-badge">Current article</span>
        </div>
        <textarea
          id="stream-text"
          v-model="inputText"
          class="stream-textarea"
          :disabled="isRunning"
          rows="5"
          placeholder="Type or paste the text you want to send..."
        ></textarea>
        <p v-if="article && !usingArticle" class="field-hint">
          Edited text is sent as plain text instead of the saved article.
        </p>
      </div>

      <div class="stream-settings">
        <label class="setting-field">
          <span>Frame rate</span>
          <select v-model.number="fps" :disabled="isRunning">
            <option :value="10">10 FPS</option>
            <option :value="15">15 FPS</option>
            <option :value="20">20 FPS</option>
            <option :value="24">24 FPS</option>
            <option :value="30">30 FPS</option>
          </select>
        </label>
        <label class="setting-field">
          <span>Block size</span>
          <select v-model.number="blockSize" :disabled="isRunning">
            <option :value="200">200 B</option>
            <option :value="300">300 B</option>
            <option :value="400">400 B</option>
            <option :value="500">500 B</option>
            <option :value="600">600 B</option>
          </select>
        </label>
        <label class="setting-field">
          <span>Symbols / QR</span>
          <select v-model.number="packetsPerFrame" :disabled="isRunning">
            <option :value="1">1</option>
            <option :value="2">2</option>
            <option :value="3">3</option>
            <option :value="4">4</option>
          </select>
        </label>
      </div>

      <div v-if="displayStats && !displayStats.error" class="stream-stats">
        <div class="stat-row">
          <span>Compressed</span>
          <strong>
            {{ formatBytes(displayStats.originalBytes) }} →
            {{ formatBytes(displayStats.compressedBytes) }}
            <span class="stat-muted">({{ displayStats.reductionLabel }})</span>
          </strong>
        </div>
        <div class="stat-row">
          <span>Fountain stream</span>
          <strong>
            {{ displayStats.blockCount }} blocks ×
            {{ displayStats.blockSize }} B
          </strong>
        </div>
        <div class="stat-row">
          <span>QR frame</span>
          <strong>
            {{ qrConfigLabel(displayStats.qrConfig) }} ·
            {{ displayStats.packetsPerFrame }} symbol{{
              displayStats.packetsPerFrame === 1 ? '' : 's'
            }}/QR
          </strong>
        </div>
        <div class="stat-row">
          <span>Estimated time</span>
          <strong>
            {{ displayStats.idealSeconds }} s ideal ·
            {{ displayStats.realisticSeconds }} s typical
          </strong>
        </div>
        <div class="stat-row">
          <span>Throughput</span>
          <strong>
            ~{{ displayStats.idealKbPerSec }} KB/s raw · ~{{
              displayStats.realisticKbPerSec
            }}
            KB/s typical
          </strong>
        </div>
        <p class="estimate-note">
          Handheld cameras usually capture 40–70% of frames. Larger QR versions
          pack more bytes per frame but need a steadier, closer camera.
        </p>
      </div>

      <div v-if="displayError" class="stream-error">
        <AlertTriangle :size="16" />
        <span>{{ displayError }}</span>
      </div>

      <div class="sender-actions">
        <button
          class="stream-primary-btn"
          :disabled="isPreparing || (!isRunning && !canStart)"
          @click="toggleRunning"
        >
          <Square v-if="isRunning" :size="16" />
          <Play v-else :size="16" />
          {{ isRunning ? 'Stop stream' : 'Start stream' }}
        </button>
        <button
          class="stream-secondary-btn"
          :disabled="!isRunning"
          @click="requestFullscreen"
        >
          <Maximize2 :size="15" />
          Fullscreen
        </button>
      </div>

      <p class="stream-tip">
        Keep this screen open and face the receiver's camera at the code. The
        sender emits a fresh fountain packet for every frame, endlessly, so
        dropped frames never need to be resent.
      </p>
    </div>

    <div ref="stageRef" class="sender-stage">
      <div class="qr-shell">
        <canvas
          ref="canvasRef"
          class="qr-canvas"
          aria-label="Animated QR stream frame"
        ></canvas>
        <div v-if="!isRunning && !isPreparing" class="qr-placeholder">
          <Radio :size="28" />
          <span>Press Start to begin the stream</span>
        </div>
        <div v-if="isPreparing" class="qr-placeholder">
          <Loader2 :size="26" class="spinner" />
          <span>Compressing and encoding…</span>
        </div>
      </div>

      <div class="stage-status">
        <span class="live-dot" :class="{ on: isRunning }"></span>
        <span>{{ isRunning ? 'Streaming' : isPreparing ? 'Preparing' : 'Stopped' }}</span>
        <template v-if="isRunning">
          <span class="stage-sep">·</span>
          <span>{{ framesSent }} frames</span>
          <span class="stage-sep">·</span>
          <span>{{ actualFps }} fps</span>
        </template>
      </div>

      <div v-if="activeStats" class="stage-meta">
        Session {{ sessionHex }} · {{ activeStats.blockCount }} blocks ×
        {{ activeStats.blockSize }} B · {{ activeStats.packetsPerFrame }}
        symbol{{ activeStats.packetsPerFrame === 1 ? '' : 's' }}/frame
      </div>
      <div v-else-if="previewStats && !previewStats.error" class="stage-meta">
        Preview {{ qrConfigLabel(previewStats.qrConfig) }} · keeps the receiver
        camera busy from the first frame
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue'
import {
  AlertTriangle,
  Loader2,
  Maximize2,
  Play,
  Radio,
  Square,
} from 'lucide-vue-next'
import {
  FountainEncoder,
  gzipCompress,
} from '../utils/qrStreamCodec'
import {
  createQrMatrix,
  drawQrMatrix,
  qrConfigLabel,
  selectQrConfig,
} from '../utils/qrStreamRender'
import {
  articleTextForStream,
  makeStreamPayload,
} from '../utils/streamPayload'

const props = defineProps({
  article: { type: Object, default: null },
  sharedBy: { type: String, default: '' },
})

const CAPTURE_FACTOR = 0.6
const OVERHEAD_FACTOR = 1.25

const originalText = ref(articleTextForStream(props.article))
const inputText = ref(originalText.value)
const fps = ref(24)
const blockSize = ref(400)
const packetsPerFrame = ref(2)

const canvasRef = ref(null)
const stageRef = ref(null)

const isRunning = ref(false)
const isPreparing = ref(false)
const error = ref('')
const previewStats = ref(null)
const activeStats = ref(null)
const framesSent = ref(0)
const actualFps = ref(0)

let encoder = null
let qrConfig = null
let nextSeq = 0
let timer = null
let nextDue = 0
let fpsWindowStart = 0
let fpsWindowFrames = 0
let previewTimer = null

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const usingArticle = computed(() => {
  if (!props.article) return false
  const hasContent =
    String(props.article.chineseContent || '').trim() ||
    String(props.article.englishContent || '').trim()
  return Boolean(hasContent) && inputText.value.trim() === originalText.value.trim()
})

const buildPayload = () =>
  makeStreamPayload({
    article: props.article,
    sharedBy: props.sharedBy,
    text: inputText.value,
    useArticle: usingArticle.value,
  })

const createStreamArtifacts = () => {
  const payload = buildPayload()
  const json = JSON.stringify(payload)
  const compressed = gzipCompress(json)
  const streamEncoder = new FountainEncoder(compressed, {
    blockSize: blockSize.value,
    packetsPerFrame: packetsPerFrame.value,
  })
  const firstFrame = streamEncoder.encodeFrame(0)
  const config = selectQrConfig(firstFrame.text)
  if (!config) {
    throw new Error(
      'This frame is too large for a V20–V30 QR code. Reduce the block size or symbols per QR.',
    )
  }

  const originalBytes = new TextEncoder().encode(json).length
  const compressedBytes = compressed.length
  const reduction = Math.round((1 - compressedBytes / originalBytes) * 100)
  const reductionLabel =
    reduction >= 0 ? `${reduction}% smaller` : `${Math.abs(reduction)}% larger`

  const packetsNeeded = Math.ceil(
    streamEncoder.blockCount * OVERHEAD_FACTOR,
  )
  const framesNeeded = Math.ceil(packetsNeeded / streamEncoder.packetsPerFrame)
  const idealSeconds = framesNeeded / fps.value
  const realisticSeconds = idealSeconds / CAPTURE_FACTOR
  const rawBytesPerSecond =
    streamEncoder.packetsPerFrame * streamEncoder.blockSize * fps.value
  const realisticBytesPerSecond =
    (rawBytesPerSecond * CAPTURE_FACTOR) / OVERHEAD_FACTOR

  return {
    streamEncoder,
    firstFrame,
    config,
    stats: {
      sessionId: streamEncoder.sessionId,
      originalBytes,
      compressedBytes,
      reductionLabel,
      blockCount: streamEncoder.blockCount,
      blockSize: streamEncoder.blockSize,
      packetsPerFrame: streamEncoder.packetsPerFrame,
      frameBytes: firstFrame.bytes.length,
      frameTextChars: firstFrame.text.length,
      qrConfig: config,
      packetsNeeded,
      framesNeeded,
      idealSeconds: idealSeconds.toFixed(1),
      realisticSeconds: realisticSeconds.toFixed(1),
      idealKbPerSec: (rawBytesPerSecond / 1024).toFixed(1),
      realisticKbPerSec: (realisticBytesPerSecond / 1024).toFixed(1),
    },
  }
}

const analyzeStream = ({ quiet = false } = {}) => {
  if (!inputText.value.trim()) {
    return quiet ? null : { error: 'Add some text to send first.' }
  }
  try {
    return createStreamArtifacts().stats
  } catch (err) {
    return { error: err?.message || 'Could not prepare this stream.' }
  }
}

const schedulePreview = () => {
  if (previewTimer) clearTimeout(previewTimer)
  previewTimer = setTimeout(() => {
    previewTimer = null
    if (isRunning.value || isPreparing.value) return
    previewStats.value = analyzeStream({ quiet: true })
  }, 180)
}

watch(
  [inputText, fps, blockSize, packetsPerFrame, () => props.article, () => props.sharedBy],
  () => {
    error.value = ''
    schedulePreview()
  },
)

watch(
  () => props.article,
  () => {
    if (isRunning.value || isPreparing.value) return
    const nextText = articleTextForStream(props.article)
    originalText.value = nextText
    inputText.value = nextText
  },
)

const displayStats = computed(() => activeStats.value || previewStats.value)
const displayError = computed(
  () => error.value || previewStats.value?.error || '',
)
const canStart = computed(
  () =>
    Boolean(inputText.value.trim()) &&
    !previewStats.value?.error &&
    previewStats.value !== null,
)
const sessionHex = computed(() => {
  const id = activeStats.value?.sessionId ?? 0
  return `0x${id.toString(16).padStart(8, '0').toUpperCase()}`
})

const drawFrame = (frame) => {
  if (!canvasRef.value || !qrConfig) return
  const matrix = createQrMatrix(frame.text, qrConfig)
  drawQrMatrix(canvasRef.value, matrix, { pixelSize: 900 })
}

const stopStream = () => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  isRunning.value = false
  actualFps.value = 0
}

const tick = () => {
  if (!isRunning.value || !encoder || !qrConfig) return
  const frame = encoder.encodeFrame(nextSeq)
  drawFrame(frame)
  nextSeq = (nextSeq + encoder.packetsPerFrame) >>> 0
  framesSent.value += 1

  const now = performance.now()
  fpsWindowFrames += 1
  if (now - fpsWindowStart >= 500) {
    actualFps.value = Math.round(
      (fpsWindowFrames * 1000) / Math.max(1, now - fpsWindowStart),
    )
    fpsWindowFrames = 0
    fpsWindowStart = now
  }

  const interval = 1000 / fps.value
  if (nextDue <= now) nextDue = now + interval
  else nextDue += interval
  if (nextDue - now > interval * 3) nextDue = now + interval
  timer = setTimeout(tick, Math.max(0, nextDue - performance.now()))
}

const startStream = async () => {
  if (!inputText.value.trim()) {
    error.value = 'Add some text to send first.'
    return
  }
  stopStream()
  error.value = ''
  isPreparing.value = true
  await nextTick()

  // Yield once so the "Preparing" state paints before the synchronous gzip
  // and fountain encoding work starts.
  await new Promise((resolve) => setTimeout(resolve, 0))

  try {
    const { streamEncoder, config, stats } = createStreamArtifacts()

    encoder = streamEncoder
    qrConfig = config
    nextSeq = 0
    framesSent.value = 0
    actualFps.value = 0
    fpsWindowFrames = 0
    fpsWindowStart = performance.now()
    nextDue = performance.now()

    activeStats.value = stats
    previewStats.value = stats
    isRunning.value = true
    tick()
  } catch (err) {
    error.value = err?.message || 'Could not start the stream.'
    stopStream()
  } finally {
    isPreparing.value = false
  }
}

const toggleRunning = () => {
  if (isRunning.value) stopStream()
  else startStream()
}

const requestFullscreen = async () => {
  const element = stageRef.value
  if (!element) return
  try {
    if (element.requestFullscreen) await element.requestFullscreen()
    else if (element.webkitRequestFullscreen) element.webkitRequestFullscreen()
  } catch {
    // Fullscreen can be blocked by the browser; the QR is still readable.
  }
}

onMounted(() => {
  previewStats.value = analyzeStream({ quiet: true })
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', stopStream)
  }
})

onBeforeUnmount(() => {
  if (previewTimer) clearTimeout(previewTimer)
  stopStream()
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', stopStream)
  }
})
</script>

<style scoped>
.stream-sender {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 420px);
  gap: 24px;
  align-items: start;
}

.sender-config {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.article-badge {
  padding: 3px 9px;
  border-radius: 999px;
  background: #eef2ff;
  color: #4338ca;
  font-size: 11px;
  font-weight: 700;
}

.stream-textarea {
  width: 100%;
  min-height: 112px;
  resize: vertical;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid #dfe5ee;
  background: #fbfcfe;
  color: #1f2937;
  font: inherit;
  font-size: 14px;
  line-height: 1.5;
  box-sizing: border-box;
}

.stream-textarea:focus {
  outline: none;
  border-color: #4a6cf7;
  box-shadow: 0 0 0 3px rgba(74, 108, 247, 0.14);
}

.stream-textarea:disabled {
  opacity: 0.7;
}

.field-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: #64748b;
}

.stream-settings {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.setting-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.setting-field select {
  width: 100%;
  padding: 8px 9px;
  border-radius: 10px;
  border: 1px solid #dfe5ee;
  background: white;
  color: #1f2937;
  font: inherit;
  font-size: 13px;
}

.stream-stats {
  padding: 12px 14px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.stat-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: #64748b;
}

.stat-row strong {
  color: #1e293b;
  font-weight: 600;
  text-align: right;
}

.stat-muted {
  color: #64748b;
  font-weight: 500;
}

.estimate-note {
  margin: 4px 0 0;
  padding-top: 8px;
  border-top: 1px dashed #dbe3ee;
  font-size: 11px;
  line-height: 1.5;
  color: #64748b;
}

.stream-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 12px;
  line-height: 1.45;
}

.sender-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.stream-primary-btn,
.stream-secondary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 16px;
  border-radius: 11px;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}

.stream-primary-btn {
  border: 1px solid #3558e8;
  background: #4a6cf7;
  color: white;
}

.stream-primary-btn:hover:not(:disabled) {
  background: #3558e8;
}

.stream-secondary-btn {
  border: 1px solid #dfe5ee;
  background: white;
  color: #334155;
}

.stream-secondary-btn:hover:not(:disabled) {
  background: #f8fafc;
}

.stream-primary-btn:disabled,
.stream-secondary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.stream-tip {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: #64748b;
}

.sender-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  background: linear-gradient(180deg, #fbfcff 0%, #f1f5fb 100%);
}

.qr-shell {
  position: relative;
  width: 100%;
  max-width: 380px;
  aspect-ratio: 1;
  border-radius: 14px;
  overflow: hidden;
  background: white;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.qr-canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
}

.qr-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 20px;
  text-align: center;
  color: #94a3b8;
  font-size: 12px;
  background: rgba(255, 255, 255, 0.92);
}

.stage-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.stage-sep {
  color: #cbd5e1;
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
}

.live-dot.on {
  background: #16a34a;
  box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.16);
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.45; }
}

.spinner {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.stage-meta {
  font-size: 10.5px;
  line-height: 1.45;
  text-align: center;
  color: #94a3b8;
  word-break: break-word;
}

.sender-stage:fullscreen {
  justify-content: center;
  padding: 24px;
  background: white;
}

.sender-stage:fullscreen .qr-shell {
  width: min(86vh, 88vw);
  max-width: none;
}

@media (max-width: 760px) {
  .stream-sender {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .sender-stage {
    order: -1;
  }

  .qr-shell {
    max-width: min(78vw, 340px);
  }
}
</style>
