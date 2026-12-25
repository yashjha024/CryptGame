/**
 * Campaign answer comparison.
 *
 * Every comparison trims the answer and ignores letter case. Beyond that, the
 * rules depend on what the cipher actually preserves, so a correct answer is
 * never rejected for formatting the cipher itself discards, and no characters
 * the cipher keeps are ignored:
 *
 *  - 'text'        Caesar, Vigenère, Monoalphabetic, Rail Fence (and Polybius
 *                  plaintext): every character matters; runs of whitespace
 *                  count as a single space.
 *  - 'compact'     Ciphertext of Polybius, Transposition, Row/Column, Playfair
 *                  and Hill, and plaintext of the two transposition ciphers:
 *                  whitespace is only grouping, so it is ignored. All other
 *                  characters (digits, "/", letters) must match exactly.
 *  - 'letters'     Plaintext of Hill and Playfair: these ciphers encrypt only
 *                  A-Z, so the expected answer is reduced to its letters and the
 *                  player's answer must equal it once whitespace is ignored.
 *                  Playfair also treats J as I.
 *
 * Accepted answers for a level are fixed when the level loads:
 *  - encrypt levels: the ciphertext produced by the cipher API;
 *  - decrypt levels: the intended plaintext, plus the cipher's literal
 *    decryption of the challenge. The latter differs from the plaintext only
 *    where the cipher adds characters it cannot remove afterwards (Playfair
 *    filler/padding X's, Hill padding X's), so both forms are accepted.
 */

const TEXT_CIPHERS = ['caesar', 'vigenere', 'monoalphabetic', 'railfence'];
const LETTER_ONLY_CIPHERS = ['hill', 'playfair'];
const COMPACT_PLAINTEXT_CIPHERS = ['transposition', 'rowcolumntransposition'];

function normalizeCipherId(cipher) {
  return String(cipher || '').toLowerCase();
}

function comparisonRule(cipher, mode) {
  const id = normalizeCipherId(cipher);
  if (mode === 'encrypt') {
    return TEXT_CIPHERS.includes(id) ? 'text' : 'compact';
  }
  if (LETTER_ONLY_CIPHERS.includes(id)) return 'letters';
  if (COMPACT_PLAINTEXT_CIPHERS.includes(id)) return 'compact';
  return 'text';
}

function mergesIJ(cipher, mode) {
  const id = normalizeCipherId(cipher);
  return mode === 'decrypt' && (id === 'playfair' || id === 'polybius');
}

function baseForm(text, cipher, mode) {
  let value = String(text == null ? '' : text).trim().toUpperCase();
  if (mergesIJ(cipher, mode)) value = value.replace(/J/g, 'I');
  return value;
}

/**
 * Canonical form of a player's submission.
 */
export function canonicalSubmission(text, cipher, mode) {
  const value = baseForm(text, cipher, mode);
  const rule = comparisonRule(cipher, mode);
  if (rule === 'text') return value.replace(/\s+/g, ' ');
  return value.replace(/\s+/g, '');
}

/**
 * Canonical form of an accepted (expected) answer.
 */
export function canonicalExpected(text, cipher, mode) {
  const value = baseForm(text, cipher, mode);
  const rule = comparisonRule(cipher, mode);
  if (rule === 'text') return value.replace(/\s+/g, ' ');
  if (rule === 'letters') return value.replace(/[^A-Z]/g, '');
  return value.replace(/\s+/g, '');
}

/**
 * Builds the canonical accepted answers for a level.
 * @param {object} params
 * @param {string} params.cipher
 * @param {'encrypt'|'decrypt'} params.mode
 * @param {string} params.plaintext - intended message
 * @param {string} params.ciphertext - cipher API output for the plaintext
 * @param {string} [params.rawDecryption] - cipher API decryption of ciphertext
 * @returns {string[]}
 */
export function buildAcceptedAnswers({ cipher, mode, plaintext, ciphertext, rawDecryption }) {
  const candidates = mode === 'encrypt' ? [ciphertext] : [plaintext, rawDecryption];
  const accepted = [];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const canonical = canonicalExpected(candidate, cipher, mode);
    if (canonical && !accepted.includes(canonical)) accepted.push(canonical);
  }
  return accepted;
}

/**
 * True when the submission matches one of the level's accepted answers.
 * @param {string} submitted
 * @param {{ cipher: string, mode: string, acceptedAnswers: string[] }} level
 */
export function isCorrectAnswer(submitted, level) {
  if (!level || !Array.isArray(level.acceptedAnswers) || level.acceptedAnswers.length === 0) {
    return false;
  }
  const canonical = canonicalSubmission(submitted, level.cipher, level.mode);
  if (!canonical) return false;
  return level.acceptedAnswers.includes(canonical);
}
