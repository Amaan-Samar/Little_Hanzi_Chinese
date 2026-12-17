// Article/text envelope sent inside the QR stream.
import { contentSignature } from './sharePayload.js'

export const STREAM_APP_ID = 'little-hanzi-stream'
export const STREAM_PAYLOAD_VERSION = 1

const cleanString = (value) => (typeof value === 'string' ? value : '')

const normalizeLikes = (value) => {
  if (!Array.isArray(value)) return []
  return [
    ...new Set(
      value
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item >= 0),
    ),
  ].sort((a, b) => a - b)
}

export const articleTextForStream = (article) => {
  if (!article) return ''
  return [cleanString(article.chineseContent), cleanString(article.englishContent)]
    .filter((part) => part.trim())
    .join('\n\n')
}

export const makeStreamPayload = ({
  article,
  sharedBy,
  text,
  useArticle = false,
}) => {
  const by = cleanString(sharedBy) || 'A friend'
  const sharedAt = Date.now()
  if (useArticle && article) {
    return {
      app: STREAM_APP_ID,
      v: STREAM_PAYLOAD_VERSION,
      kind: 'article',
      title:
        cleanString(article.title) ||
        cleanString(article.chineseContent).slice(0, 60) ||
        'Shared article',
      chineseContent: cleanString(article.chineseContent),
      englishContent: cleanString(article.englishContent),
      likedParagraphs: normalizeLikes(article.likedParagraphs),
      sharedBy: by,
      sharedAt,
    }
  }
  return {
    app: STREAM_APP_ID,
    v: STREAM_PAYLOAD_VERSION,
    kind: 'text',
    title: cleanString(article?.title) || 'Shared text',
    text: cleanString(text),
    sharedBy: by,
    sharedAt,
  }
}

const parseObject = (value, fallbackText = '') => {
  if (!value || typeof value !== 'object') {
    return {
      kind: 'text',
      title: '',
      text: fallbackText,
      sharedBy: 'A friend',
      sharedAt: Date.now(),
    }
  }
  const sharedBy = cleanString(value.sharedBy) || 'A friend'
  const sharedAt = Number(value.sharedAt) || Date.now()

  if (value.kind === 'article') {
    const chineseContent = cleanString(value.chineseContent)
    const englishContent = cleanString(value.englishContent)
    if (chineseContent.trim() || englishContent.trim()) {
      return {
        kind: 'article',
        article: {
          title:
            cleanString(value.title) ||
            chineseContent.slice(0, 60) ||
            'Shared article',
          chineseContent,
          englishContent,
          likedParagraphs: normalizeLikes(value.likedParagraphs),
          sharedBy,
          sharedAt,
          timestamp: sharedAt,
          contentHash: contentSignature(chineseContent),
          part: 'full',
        },
      }
    }
  }

  const text = cleanString(value.text) || fallbackText
  if (text.trim()) {
    return {
      kind: 'text',
      title: cleanString(value.title) || 'Shared text',
      text,
      sharedBy,
      sharedAt,
    }
  }
  return null
}

export const parseStreamPayload = (raw) => {
  const text = cleanString(raw)
  if (!text.trim()) return null
  try {
    return parseObject(JSON.parse(text), text)
  } catch {
    // Anything that is not our JSON envelope is still shareable as raw text.
    return parseObject(null, text)
  }
}
