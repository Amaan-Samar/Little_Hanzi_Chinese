// Small text helpers shared by the Chinese reader.
//
// Paragraphs are separated by a blank line or a list marker at the start of a
// line. Keep this in sync with the paragraph splitting used by FontConverter so
// bookmark indexes line up.

// Bullets, numbered list markers, and common Chinese list markers. A marker
// only counts when it is followed by whitespace, so hyphenated words such as
// "-hello" are left alone.
const LIST_MARKER_RE =
  /^\s*(?:(?:[-*+•·▪▫‣◦–—])|(?:\d{1,3}[.)])|(?:[a-zA-Z][.)])|(?:\(\d{1,3}\))|(?:（\d{1,3}）)|(?:[①-⑳]))\s+/

/**
 * Whether a line begins with a list marker.
 * @param {string} line
 * @returns {boolean}
 */
export function isListMarkerLine(line) {
  return LIST_MARKER_RE.test(String(line || ''))
}

/**
 * Normalize line endings and collapse long runs of blank lines.
 * @param {string} text
 * @returns {string}
 */
export function normalizeParagraphBreaks(text) {
  return (text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/(?:\n[ \t]*){3,}/g, '\n\n')
    .replace(/[ \t]+$/gm, '')
}

/**
 * Split normalized text into paragraph entries with source offsets.
 * Blank lines end a paragraph, and every list marker starts a new paragraph so
 * each bullet can be rendered in its own container. Non-marker lines after a
 * marker stay with that item, which keeps wrapped bullet text together.
 *
 * @param {string} text
 * @returns {{ start: number, end: number, text: string }[]}
 */
function splitParagraphEntries(text) {
  const normalized = normalizeParagraphBreaks(text)
  if (!normalized.trim()) return []

  const entries = []
  let current = null
  let offset = 0

  const flush = () => {
    if (current && current.end > current.start) {
      entries.push({
        ...current,
        text: normalized.slice(current.start, current.end),
      })
    }
    current = null
  }

  for (const line of normalized.split('\n')) {
    const lineStart = offset
    const lineEnd = lineStart + line.length
    offset = lineEnd + 1

    if (!line.trim()) {
      flush()
      continue
    }

    const leading = line.length - line.trimStart().length
    const trailing = line.length - line.trimEnd().length
    const start = lineStart + leading
    const end = lineEnd - trailing

    if (!current || isListMarkerLine(line)) {
      flush()
      current = { start, end }
    } else {
      current.end = end
    }
  }

  flush()
  return entries
}

/**
 * Split a text into non-empty paragraphs.
 * @param {string} text
 * @returns {string[]}
 */
export function splitParagraphs(text) {
  return splitParagraphEntries(text).map((entry) => entry.text)
}

/**
 * Count paragraphs in a text.
 * @param {string} text
 * @returns {number}
 */
export function countParagraphs(text) {
  return splitParagraphs(text).length
}

/**
 * Remove the English articles "the", "a", and "an" from a display string.
 *
 * The stored article is never modified: this only runs on text that is about
 * to be rendered, so sharing, backups, and editing keep the original wording.
 * Sentence starts are re-capitalised after the article disappears.
 *
 * @param {string} text
 * @returns {string}
 */
export function stripEnglishArticles(text) {
  if (!text) return ''

  // Remember when the removed article was capitalised, so the following word
  // can take over the capital letter (e.g. "The cat" → "Cat").
  const articleMark = '\u0000'

  return String(text)
    // Leave abbreviations such as "a.m." and "a.com" alone.
    .replace(/\b(?:the|an|a)\b(?!\.\w)/gi, (match) =>
      /^[A-Z]/.test(match) ? articleMark : '',
    )
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/[ \t]+([)\]}])/g, '$1')
    .replace(/([([{])[ \t]+/g, '$1')
    .replace(/(^|[\s([{])"[ \t]+/g, '$1"')
    .replace(/[ \t]+"(\s|$)/g, '"$1')
    .replace(/“ [ \t]*/g, '“')
    .replace(/[ \t]+”/g, '”')
    .replace(/[ \t]+$/gm, '')
    .replace(/^[ \t]+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(
      new RegExp(`${articleMark}[ \\t]*([a-z])`, 'g'),
      (match, letter) => letter.toUpperCase(),
    )
    .replace(new RegExp(articleMark, 'g'), '')
    .trim()
}

/**
 * Collapse runs of the same letter to a single letter, so "letter" becomes
 * "leter", "Smegglutide" becomes "Smeglutide", and "successful" becomes
 * "sucesful". The first letter keeps its case.
 *
 * @param {string} text
 * @returns {string}
 */
export function collapseRepeatedLetters(text) {
  if (!text) return ''
  return String(text).replace(/([A-Za-z])\1+/gi, '$1')
}

/**
 * Count Han characters in a text. Punctuation and Latin letters are ignored,
 * which matches how Chinese reading progress is usually measured.
 * @param {string} text
 * @returns {number}
 */
export function countChineseCharacters(text) {
  const matches = String(text || '').match(
    /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g,
  )
  return matches ? matches.length : 0
}

/**
 * Count English words. Contractions and hyphenated words count as one word,
 * and numbers count as words too.
 * @param {string} text
 * @returns {number}
 */
export function countEnglishWords(text) {
  const matches = String(text || '').match(
    /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g,
  )
  return matches ? matches.length : 0
}

/**
 * Return the character range of every paragraph in a textarea value.
 * Useful for scrolling/focusing the paragraph the reader tapped.
 *
 * @param {string} text
 * @returns {{ start: number, end: number, text: string }[]}
 */
export function getParagraphRanges(text) {
  return splitParagraphEntries(text)
}
