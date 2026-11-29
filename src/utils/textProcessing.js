// Small text helpers shared by the Chinese reader.
//
// Paragraphs are separated by a blank line. Keep this in sync with the
// paragraph splitting used by FontConverter so bookmark indexes line up.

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
 * Split a text into non-empty paragraphs.
 * @param {string} text
 * @returns {string[]}
 */
export function splitParagraphs(text) {
  if (!text || !text.trim()) return []
  return normalizeParagraphBreaks(text)
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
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
  const normalized = (text || '').replace(/\r\n?/g, '\n')
  if (!normalized) return []

  const parts = normalized.split(/(\n\s*\n)/)
  const ranges = []
  let offset = 0

  for (const part of parts) {
    if (/^\n\s*\n$/.test(part)) {
      offset += part.length
      continue
    }

    const leading = part.length - part.trimStart().length
    const trailing = part.length - part.trimEnd().length
    const content = part.trim()

    if (content) {
      ranges.push({
        start: offset + leading,
        end: offset + part.length - trailing,
        text: content,
      })
    }

    offset += part.length
  }

  return ranges
}
