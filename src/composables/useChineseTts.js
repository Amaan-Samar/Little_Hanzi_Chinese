import { onBeforeUnmount, onMounted, ref } from 'vue'

const CHINESE_LANG_RE = /^(zh|cmn|yue)([-_]|$)/i
const CHINESE_VOICE_NAME_RE = /chinese|mandarin|cantonese|普通话|中文|國語|国语/i

// Native Web Speech synthesis support varies a lot between platforms. Only
// advertise the feature once a Chinese voice is actually available, otherwise
// the buttons would appear on devices where tapping them can never speak.
export function useChineseTts() {
  const supported = ref(false)
  const speakingIndex = ref(null)

  let synthesis = null
  let activeUtterance = null
  let voicesPoll = null
  let pollAttempts = 0

  const getSynthesis = () => {
    if (typeof window === 'undefined') return null
    if (!('speechSynthesis' in window)) return null
    if (typeof window.SpeechSynthesisUtterance !== 'function') return null
    return window.speechSynthesis || null
  }

  const findChineseVoice = () => {
    if (!synthesis) return null
    const voices = synthesis.getVoices?.() || []
    if (!voices.length) return null
    return (
      voices.find((voice) => /^zh[-_]CN/i.test(voice.lang || '')) ||
      voices.find((voice) => CHINESE_LANG_RE.test(voice.lang || '')) ||
      voices.find((voice) => CHINESE_VOICE_NAME_RE.test(voice.name || '')) ||
      null
    )
  }

  const refreshSupport = () => {
    synthesis = getSynthesis()
    if (!synthesis) {
      supported.value = false
      return false
    }
    const hasChineseVoice = Boolean(findChineseVoice())
    supported.value = hasChineseVoice
    if (hasChineseVoice && voicesPoll) {
      clearInterval(voicesPoll)
      voicesPoll = null
    }
    return hasChineseVoice
  }

  const clearActive = () => {
    activeUtterance = null
    speakingIndex.value = null
  }

  const stop = () => {
    clearActive()
    try {
      synthesis?.cancel()
    } catch {
      // Cancelling after the synthesis object was torn down can throw.
    }
  }

  const speak = (text, key = 0) => {
    const value = String(text ?? '').trim()
    if (!value) return false

    if (!refreshSupport()) return false

    // Tapping the active paragraph again stops it.
    if (speakingIndex.value === key) {
      stop()
      return false
    }

    try {
      synthesis.cancel()
      if (synthesis.paused) synthesis.resume()

      const utterance = new window.SpeechSynthesisUtterance(value)
      utterance.lang = 'zh-CN'
      utterance.rate = 0.95
      const voice = findChineseVoice()
      if (voice) utterance.voice = voice

      utterance.onstart = () => {
        if (activeUtterance === utterance) speakingIndex.value = key
      }
      utterance.onend = () => {
        if (activeUtterance === utterance) clearActive()
      }
      utterance.onerror = () => {
        if (activeUtterance === utterance) clearActive()
      }

      activeUtterance = utterance
      speakingIndex.value = key
      synthesis.speak(utterance)
      return true
    } catch {
      clearActive()
      return false
    }
  }

  const toggle = (text, key = 0) => speak(text, key)

  onMounted(() => {
    if (!getSynthesis()) return

    if (!refreshSupport()) {
      pollAttempts = 0
      voicesPoll = setInterval(() => {
        pollAttempts += 1
        if (refreshSupport() || pollAttempts >= 12) {
          clearInterval(voicesPoll)
          voicesPoll = null
        }
      }, 500)
    }

    synthesis?.addEventListener?.('voiceschanged', refreshSupport)
  })

  onBeforeUnmount(() => {
    if (voicesPoll) clearInterval(voicesPoll)
    voicesPoll = null
    synthesis?.removeEventListener?.('voiceschanged', refreshSupport)
    stop()
  })

  return {
    supported,
    speakingIndex,
    speak,
    stop,
    toggle,
  }
}
