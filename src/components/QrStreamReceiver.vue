<template>
  <div class="stream-receiver">
    <div class="camera-column">
      <div class="camera-frame">
        <QrcodeStream
          v-if="!result"
          :key="cameraKey"
          :constraints="cameraConstraints"
          :paused="scanningPaused"
          :track="drawTrack"
          @detect="onDetect"
          @camera-on="onCameraOn"
          @camera-off="onCameraOff"
          @error="onCameraError"
        />
        <div v-if="result" class="camera-complete">
          <CheckCircle2 :size="38" />
          <strong>Stream complete</strong>
          <span>{{ resultTitle }}</span>
        </div>
        <div v-else-if="!cameraActive" class="camera-placeholder">
          <CameraOff v-if="error" :size="30" />
          <Camera v-else :size="30" />
          <p>
            {{
              error ||
              (scanningPaused ? 'Camera paused.' : 'Starting rear camera…')
            }}
          </p>
        </div>
        <div v-if="!result && cameraActive" class="scan-guide"></div>
      </div>

      <div class="camera-status-row">
        <span class="camera-dot" :class="{ on: cameraActive && !scanningPaused }"></span>
        <span v-if="result">Ready to save</span>
        <span v-else-if="scanningPaused">Scanning paused</span>
        <span v-else-if="scanRate > 0">{{ scanRate }} QR frames/s</span>
        <span v-else-if="cameraActive">Waiting for QR frames…</span>
        <span v-else>Camera off</span>
      </div>

      <div class="camera-actions">
        <button class="stream-secondary-btn" @click="chooseImage">
          <ImageUp :size="15" />
          Choose image
        </button>
        <button class="stream-secondary-btn" @click="restartCamera">
          <RefreshCw :size="15" />
          Restart camera
        </button>
        <QrcodeCapture
          ref="captureInputRef"
          class="capture-input"
          @detect="onImageDetect"
        />
      </div>

      <div v-if="imageMessage" class="stream-error">
        <AlertTriangle :size="15" />
        <span>{{ imageMessage }}</span>
      </div>
      <div v-else-if="error" class="stream-error">
        <AlertTriangle :size="15" />
        <span>{{ error }}</span>
      </div>

      <p class="camera-note">
        Point the rear camera at the sender's animated QR codes. Each frame is a
        fresh fountain packet, so dropped or blurry frames do not need to be
        resent.
      </p>
    </div>

    <div class="receiver-panel">
      <div v-if="result" class="result-card">
        <div class="result-head">
          <span class="result-badge">
            <CheckCircle2 :size="13" />
            Stream received
          </span>
          <h4>{{ resultTitle }}</h4>
          <p class="result-meta">
            From {{ resultSharedBy }}
            <template v-if="meta">
              · {{ formatBytes(meta.totalLength) }} compressed ·
              {{ meta.blockCount }} blocks · {{ collectedCount }} packets ·
              session {{ sessionHex }}
            </template>
          </p>
        </div>

        <div class="result-content">
          <template v-if="result.kind === 'article'">
            <section v-if="result.article.chineseContent.trim()">
              <h5>中文 Chinese</h5>
              <p class="article-text">{{ result.article.chineseContent }}</p>
            </section>
            <section v-if="result.article.englishContent.trim()">
              <h5>English</h5>
              <p class="article-text">{{ result.article.englishContent }}</p>
            </section>
          </template>
          <template v-else>
            <section>
              <h5>Shared text</h5>
              <p class="article-text">{{ result.text }}</p>
            </section>
          </template>
        </div>

        <div class="result-actions">
          <button class="stream-primary-btn" @click="saveResult">
            <Save :size="15" />
            Save to History
          </button>
          <button class="stream-secondary-btn" @click="copyResult">
            <Check v-if="copied" :size="15" />
            <Copy v-else :size="15" />
            {{ copied ? 'Copied' : 'Copy text' }}
          </button>
          <button class="stream-ghost-btn" @click="resetSession">
            <RotateCcw :size="14" />
            Receive another
          </button>
        </div>
      </div>

      <template v-else>
        <div class="progress-card">
          <div class="progress-top">
            <span class="progress-label">Collecting fountain packets</span>
            <strong class="progress-percent">{{ percent }}%</strong>
          </div>
          <div
            class="progress-track"
            role="progressbar"
            :aria-valuenow="percent"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="QR stream progress"
          >
            <div class="progress-fill" :style="{ width: `${percent}%` }"></div>
          </div>
          <p class="progress-count">
            {{ collectedCount }} packet{{ collectedCount === 1 ? '' : 's' }}
            collected, {{ percent }}% complete
          </p>
          <p class="progress-detail">
            <template v-if="meta">
              {{ rank }} / {{ meta.blockCount }} source blocks recovered
            </template>
            <template v-else>
              Waiting for the first Little Hanzi stream frame
            </template>
          </p>
        </div>

        <div v-if="meta" class="info-grid">
          <div class="info-cell">
            <span>Session</span>
            <strong>{{ sessionHex }}</strong>
          </div>
          <div class="info-cell">
            <span>Compressed size</span>
            <strong>{{ formatBytes(meta.totalLength) }}</strong>
          </div>
          <div class="info-cell">
            <span>Block size</span>
            <strong>{{ meta.blockSize }} B</strong>
          </div>
          <div class="info-cell">
            <span>Source blocks</span>
            <strong>{{ meta.blockCount }}</strong>
          </div>
        </div>

        <p v-if="restoredNotice" class="receiver-note">
          Restored {{ collectedCount }} saved packet{{
            collectedCount === 1 ? '' : 's'
          }}
          after refresh. Decoding is rebuilt from the collected packets.
        </p>

        <p v-if="foreignFrames > 0" class="receiver-note warn">
          Discarded {{ foreignFrames }} frame{{
            foreignFrames === 1 ? '' : 's'
          }}
          from another session.
        </p>

        <p v-if="storageBlocked" class="receiver-note warn">
          Browser storage is full, so progress is only kept while this page
          stays open.
        </p>

        <p v-if="!meta" class="empty-hint">
          Start the stream on the other device, then hold its animated QR code
          in front of this camera. A frame is accepted as soon as it is read.
        </p>

        <p class="receiver-tip">
          Duplicate packets are ignored automatically. The article appears as
          soon as slightly more than the source block count has been collected,
          typically around 1.2×.
        </p>

        <div v-if="meta" class="panel-actions">
          <button class="stream-secondary-btn" @click="togglePause">
            <Play v-if="scanningPaused" :size="15" />
            <Pause v-else :size="15" />
            {{ scanningPaused ? 'Resume scanning' : 'Pause scanning' }}
          </button>
          <button class="stream-ghost-btn" @click="resetSession">
            <RotateCcw :size="14" />
            Reset session
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Copy,
  ImageUp,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
} from 'lucide-vue-next'
import {
  QrcodeCapture,
  QrcodeStream,
  setZXingModuleOverrides,
} from 'vue-qrcode-reader'
import {
  FountainDecoder,
  base64UrlToBytes,
  bytesToBase64Url,
  gzipDecompress,
  parseFrameText,
} from '../utils/qrStreamCodec'
import { parseStreamPayload } from '../utils/streamPayload'
import { contentSignature } from '../utils/sharePayload'
import { copyText } from '../utils/clipboard'

const STORAGE_KEY = 'littleHanzi_qrStreamV1'

// vue-qrcode-reader's detector normally downloads its WASM from a CDN. Point
// it at the copy shipped with the app so scanning works offline.
const basePath = (() => {
  const base = import.meta.env.BASE_URL || '/'
  return base.endsWith('/') ? base : `${base}/`
})()
const localReaderWasm = new URL(
  `${basePath}vendor/zxing_reader.wasm`,
  typeof window !== 'undefined' ? window.location.href : 'http://localhost/',
).href

setZXingModuleOverrides({
  locateFile: () => localReaderWasm,
})

const emit = defineEmits(['save-article', 'notify'])

// Passed at module level so QrcodeStream lowers its scan delay to 40 ms and
// skips the default 500 ms throttle. Kept free of reactive state on purpose.
const drawTrack = (detectedCodes, ctx) => {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  if (!detectedCodes?.length) return
  ctx.lineWidth = Math.max(2, ctx.canvas.width / 220)
  ctx.strokeStyle = '#4ade80'
  ctx.fillStyle = 'rgba(74, 222, 128, 0.14)'
  for (const code of detectedCodes) {
    const points = code?.cornerPoints
    if (!points?.length) continue
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
}

const cameraConstraints = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 1920 },
  height: { ideal: 1080 },
}

const meta = ref(null)
const collectedCount = ref(0)
const rank = ref(0)
const complete = ref(false)
const result = ref(null)
const error = ref('')
const imageMessage = ref('')
const foreignFrames = ref(0)
const restoredNotice = ref(false)
const storageBlocked = ref(false)
const cameraActive = ref(false)
const scanningPaused = ref(false)
const scanRate = ref(0)
const copied = ref(false)
const cameraKey = ref(0)
const captureInputRef = ref(null)

let decoder = null
let persistTimer = null
let copiedTimer = null
let rateTimer = null
let rateWindowStart = 0
let rateEvents = 0
let resultSaved = false
// seq -> base64url(payload) for every distinct packet received, so refresh
// can rebuild the decoder from scratch without any hidden state.
const packetStore = new Map()

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const percent = computed(() => {
  if (complete.value) return 100
  if (!meta.value?.blockCount) return 0
  return Math.min(99, Math.floor((rank.value / meta.value.blockCount) * 100))
})

const sessionHex = computed(() => {
  const id = meta.value?.sessionId ?? 0
  return `0x${id.toString(16).padStart(8, '0').toUpperCase()}`
})

const resultTitle = computed(() => {
  if (!result.value) return ''
  if (result.value.kind === 'article') {
    return result.value.article.title || 'Shared article'
  }
  return result.value.title || 'Shared text'
})

const resultSharedBy = computed(() => {
  if (!result.value) return 'A friend'
  if (result.value.kind === 'article') {
    return result.value.article.sharedBy || 'A friend'
  }
  return result.value.sharedBy || 'A friend'
})

const getStorage = () => {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

const clearSavedSession = () => {
  const store = getStorage()
  try {
    store?.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}

const syncProgress = () => {
  if (!decoder) {
    collectedCount.value = 0
    rank.value = 0
    complete.value = false
    return
  }
  collectedCount.value = decoder.collected
  rank.value = decoder.rank
  complete.value = decoder.complete
}

const persistNow = () => {
  if (!decoder || !meta.value || resultSaved) return
  const store = getStorage()
  if (!store) return
  try {
    store.setItem(
      STORAGE_KEY,
      JSON.stringify({
        v: 1,
        meta: meta.value,
        packets: Array.from(packetStore.entries()),
      }),
    )
    storageBlocked.value = false
  } catch {
    storageBlocked.value = true
  }
}

const schedulePersist = () => {
  if (persistTimer) return
  persistTimer = setTimeout(() => {
    persistTimer = null
    persistNow()
  }, 400)
}

const finishDecode = () => {
  if (!decoder || !decoder.complete) return
  try {
    const bytes = decoder.recover()
    if (!bytes) throw new Error('Could not reconstruct the stream.')
    const parsed = parseStreamPayload(gzipDecompress(bytes))
    if (!parsed) throw new Error('The received text was empty.')
    result.value = parsed
    complete.value = true
    rank.value = decoder.blockCount
    collectedCount.value = decoder.collected
    error.value = ''
  } catch (err) {
    console.error('QR stream decode failed:', err)
    error.value =
      'All blocks arrived, but the article could not be decoded. Reset and scan again.'
  }
}

const acceptFrame = (frame) => {
  if (result.value) return 'ignored'

  if (!decoder) {
    decoder = FountainDecoder.fromFrame(frame)
    meta.value = {
      sessionId: decoder.sessionId,
      totalLength: decoder.totalLength,
      blockCount: decoder.blockCount,
      blockSize: decoder.blockSize,
    }
    packetStore.clear()
    restoredNotice.value = false
    foreignFrames.value = 0
  }

  if (!decoder.matches(frame)) {
    foreignFrames.value += 1
    return 'foreign'
  }

  const outcome = decoder.addFrame(frame)
  if (!outcome.accepted) {
    if (outcome.foreign || outcome.mismatch) foreignFrames.value += 1
    return 'foreign'
  }

  let storedNew = 0
  for (const packet of frame.packets) {
    if (!packetStore.has(packet.seq)) {
      packetStore.set(packet.seq, bytesToBase64Url(packet.payload))
      storedNew += 1
    }
  }

  syncProgress()
  if (outcome.added > 0 || storedNew > 0) schedulePersist()

  if (decoder.complete) {
    if (persistTimer) {
      clearTimeout(persistTimer)
      persistTimer = null
    }
    finishDecode()
    persistNow()
  }

  return outcome.added > 0 ? 'accepted' : 'duplicate'
}

const handleRawText = (rawValue) => {
  if (typeof rawValue !== 'string' || !rawValue) return false
  const frame = parseFrameText(rawValue)
  if (!frame) return false
  acceptFrame(frame)
  return true
}

const noteDetected = () => {
  const now = performance.now()
  if (!rateWindowStart) rateWindowStart = now
  rateEvents += 1
  if (now - rateWindowStart >= 1000) {
    scanRate.value = Math.round(
      (rateEvents * 1000) / Math.max(1, now - rateWindowStart),
    )
    rateEvents = 0
    rateWindowStart = now
  }
  if (rateTimer) clearTimeout(rateTimer)
  rateTimer = setTimeout(() => {
    scanRate.value = 0
    rateEvents = 0
    rateWindowStart = 0
  }, 1500)
}

const onDetect = (detectedCodes) => {
  if (!detectedCodes?.length) return
  noteDetected()
  for (const code of detectedCodes) {
    handleRawText(code?.rawValue)
  }
}

const onImageDetect = (detectedCodes) => {
  imageMessage.value = ''
  if (!detectedCodes?.length) {
    imageMessage.value = 'No QR code was found in that image.'
    return
  }
  let streamFrames = 0
  for (const code of detectedCodes) {
    if (handleRawText(code?.rawValue)) streamFrames += 1
  }
  if (!streamFrames) {
    imageMessage.value = 'That QR code is not a Little Hanzi stream frame.'
  } else {
    noteDetected()
  }
}

const chooseImage = () => {
  const input = captureInputRef.value?.$el
  if (!input) return
  input.value = ''
  input.click()
}

const cameraErrorMessage = (err) => {
  const name = err?.name || ''
  switch (name) {
    case 'NotAllowedError':
      return 'Camera permission was denied. Allow it in your browser settings, or choose an image instead.'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera was found on this device. Choose an image instead.'
    case 'NotReadableError':
      return 'The camera is busy in another app. Close it and restart the camera, or choose an image.'
    case 'OverconstrainedError':
      return 'This camera does not support the requested video mode. Try restarting the camera.'
    case 'InsecureContextError':
      return 'Camera access needs HTTPS or localhost. Open the app securely or choose an image.'
    case 'StreamApiNotSupportedError':
      return 'This browser does not support camera access. Choose an image instead.'
    case 'StreamLoadTimeoutError':
      return 'The camera took too long to start. Restart the camera or choose an image.'
    default:
      return 'Could not start the camera. Restart the camera or choose an image instead.'
  }
}

const onCameraOn = () => {
  cameraActive.value = true
  error.value = ''
}

const onCameraOff = () => {
  cameraActive.value = false
}

const onCameraError = (err) => {
  console.warn('QR stream camera error:', err)
  cameraActive.value = false
  error.value = cameraErrorMessage(err)
}

const restartCamera = () => {
  error.value = ''
  imageMessage.value = ''
  scanningPaused.value = false
  cameraKey.value += 1
}

const togglePause = () => {
  scanningPaused.value = !scanningPaused.value
}

const resetSession = () => {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  decoder = null
  packetStore.clear()
  meta.value = null
  result.value = null
  error.value = ''
  imageMessage.value = ''
  foreignFrames.value = 0
  restoredNotice.value = false
  storageBlocked.value = false
  scanningPaused.value = false
  scanRate.value = 0
  copied.value = false
  resultSaved = false
  syncProgress()
  clearSavedSession()
  cameraKey.value += 1
}

const resultText = () => {
  if (!result.value) return ''
  if (result.value.kind === 'article') {
    return [
      result.value.article.chineseContent,
      result.value.article.englishContent,
    ]
      .filter((part) => String(part || '').trim())
      .join('\n\n')
  }
  return result.value.text || ''
}

const copyResult = async () => {
  if (!(await copyText(resultText()))) {
    emit('notify', 'Could not copy the text.', 'error')
    return
  }
  copied.value = true
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => {
    copied.value = false
  }, 1800)
}

const articleForResult = () => {
  if (!result.value) return null
  if (result.value.kind === 'article') return result.value.article
  const text = result.value.text || ''
  return {
    title: result.value.title || 'Shared text',
    chineseContent: text,
    englishContent: '',
    likedParagraphs: [],
    sharedBy: result.value.sharedBy || 'A friend',
    sharedAt: result.value.sharedAt || Date.now(),
    timestamp: result.value.sharedAt || Date.now(),
    contentHash: contentSignature(text),
    part: 'full',
  }
}

const saveResult = () => {
  const article = articleForResult()
  if (!article) return
  resultSaved = true
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  clearSavedSession()
  emit('save-article', article)
}

const restoreSession = () => {
  const store = getStorage()
  let saved = null
  try {
    const raw = store?.getItem(STORAGE_KEY)
    if (!raw) return
    saved = JSON.parse(raw)
  } catch {
    clearSavedSession()
    return
  }
  if (!saved?.meta || !Array.isArray(saved.packets)) return

  try {
    const restored = new FountainDecoder(saved.meta)
    const entries = []
    for (const entry of saved.packets) {
      if (!Array.isArray(entry) || entry.length !== 2) continue
      const seq = Number(entry[0])
      const payload = base64UrlToBytes(entry[1])
      restored.addPacket(seq, payload)
      entries.push([seq, entry[1]])
    }
    decoder = restored
    meta.value = {
      sessionId: restored.sessionId,
      totalLength: restored.totalLength,
      blockCount: restored.blockCount,
      blockSize: restored.blockSize,
    }
    packetStore.clear()
    for (const [seq, encoded] of entries) packetStore.set(seq, encoded)
    syncProgress()
    if (restored.complete) {
      finishDecode()
    } else if (restored.collected > 0) {
      restoredNotice.value = true
    }
  } catch {
    decoder = null
    packetStore.clear()
    meta.value = null
    syncProgress()
    clearSavedSession()
  }
}

onMounted(() => {
  restoreSession()
  window.addEventListener('pagehide', persistNow)
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

const handleVisibilityChange = () => {
  if (document.visibilityState === 'hidden') persistNow()
}

onBeforeUnmount(() => {
  persistNow()
  if (persistTimer) clearTimeout(persistTimer)
  if (copiedTimer) clearTimeout(copiedTimer)
  if (rateTimer) clearTimeout(rateTimer)
  window.removeEventListener('pagehide', persistNow)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})
</script>

<style scoped>
.stream-receiver {
  display: grid;
  grid-template-columns: minmax(280px, 390px) minmax(0, 1fr);
  gap: 22px;
  align-items: start;
}

.camera-column {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.camera-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  max-height: 62vh;
  border-radius: 16px;
  overflow: hidden;
  background: #0f172a;
  border: 1px solid #1e293b;
}

.camera-frame :deep(video) {
  object-fit: cover;
}

.camera-placeholder,
.camera-complete {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 22px;
  text-align: center;
  color: #cbd5e1;
  background: #0f172a;
}

.camera-placeholder p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  max-width: 280px;
}

.camera-complete {
  gap: 6px;
  color: #bbf7d0;
  background: linear-gradient(180deg, #0f172a 0%, #102a1e 100%);
}

.camera-complete strong {
  font-size: 15px;
}

.camera-complete span {
  font-size: 12px;
  color: #86efac;
  word-break: break-word;
}

.scan-guide {
  position: absolute;
  inset: 12%;
  border: 2px solid rgba(255, 255, 255, 0.72);
  border-radius: 16px;
  box-shadow: 0 0 0 999px rgba(15, 23, 42, 0.15);
  pointer-events: none;
  z-index: 1;
}

.camera-status-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.camera-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #cbd5e1;
}

.camera-dot.on {
  background: #16a34a;
  box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.16);
}

.camera-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.capture-input {
  display: none;
}

.camera-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: #64748b;
  text-align: center;
}

.receiver-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.progress-card {
  padding: 15px 16px;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
}

.progress-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.progress-label {
  font-size: 12px;
  font-weight: 700;
  color: #334155;
}

.progress-percent {
  font-size: 20px;
  color: #4a6cf7;
  font-variant-numeric: tabular-nums;
}

.progress-track {
  height: 10px;
  margin-top: 10px;
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #4a6cf7 0%, #22c55e 100%);
  transition: width 0.18s ease;
}

.progress-count {
  margin: 10px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
}

.progress-detail {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: #64748b;
}

.info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.info-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: white;
  min-width: 0;
}

.info-cell span {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #94a3b8;
}

.info-cell strong {
  font-size: 12.5px;
  color: #1e293b;
  word-break: break-word;
}

.receiver-note {
  margin: 0;
  padding: 9px 11px;
  border-radius: 9px;
  border: 1px solid #dbeafe;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 11.5px;
  line-height: 1.5;
}

.receiver-note.warn {
  border-color: #fde68a;
  background: #fffbeb;
  color: #92400e;
}

.empty-hint {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: #475569;
}

.receiver-tip {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: #64748b;
}

.panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stream-error {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 9px 11px;
  border-radius: 10px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 11.5px;
  line-height: 1.45;
}

.stream-error svg {
  flex-shrink: 0;
  margin-top: 1px;
}

.result-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px;
  border: 1px solid #bbf7d0;
  border-radius: 14px;
  background: #f7fdf9;
}

.result-head {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.result-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  padding: 3px 9px;
  border-radius: 999px;
  background: #dcfce7;
  color: #166534;
  font-size: 11px;
  font-weight: 700;
}

.result-head h4 {
  margin: 0;
  font-size: 16px;
  color: #14532d;
  word-break: break-word;
}

.result-meta {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: #4b5563;
  word-break: break-word;
}

.result-content {
  max-height: 42vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 11px;
  background: white;
}

.result-content section {
  min-width: 0;
}

.result-content h5 {
  margin: 0 0 5px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #94a3b8;
}

.article-text {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13.5px;
  line-height: 1.65;
  color: #1f2937;
}

.result-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stream-primary-btn,
.stream-secondary-btn,
.stream-ghost-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 13px;
  border-radius: 10px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.stream-primary-btn {
  border: 1px solid #3558e8;
  background: #4a6cf7;
  color: white;
}

.stream-primary-btn:hover {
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

.stream-ghost-btn {
  border: 1px solid transparent;
  background: transparent;
  color: #64748b;
}

.stream-ghost-btn:hover {
  background: #f1f5f9;
  color: #334155;
}

.secondary-btn:disabled,
.stream-secondary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 760px) {
  .stream-receiver {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .camera-frame {
    max-width: 360px;
    margin: 0 auto;
  }

  .camera-column {
    order: -1;
  }

  .result-content {
    max-height: 34vh;
  }
}
</style>
