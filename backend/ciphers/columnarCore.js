/**
 * Shared core for the keyword columnar transposition ciphers
 * (transposition.js and rowColumnTransposition.js).
 *
 * Padding convention: NO padding is added. The text is written row by row
 * under the key and columns are read in key order; when the last row is short,
 * the trailing columns are simply one character shorter (an "irregular"
 * columnar transposition). Decryption derives each column's length from the
 * ciphertext length, so every character, including any genuine `X`, is
 * recovered exactly.
 *
 * Compatibility: earlier versions padded the last row with `X`. Such legacy
 * ciphertext always has a length that is a multiple of the key length; this
 * decryption reads it as a full grid, so it returns the original text followed
 * by the old padding `X`s. Padding is never deleted, because it cannot be told
 * apart from genuine trailing `X`s.
 */

/**
 * Column read order: key characters sorted alphabetically; repeated key
 * characters keep their left-to-right order (stable sort).
 * @param {string} cleanKey
 * @returns {number[]} column indices in reading order
 */
function columnOrder(cleanKey) {
  return Array.from({ length: cleanKey.length }, (_, i) => i).sort((a, b) => {
    if (cleanKey[a] !== cleanKey[b]) return cleanKey[a].localeCompare(cleanKey[b]);
    return a - b;
  });
}

/**
 * @param {string} cleanText - text with whitespace already removed
 * @param {string} cleanKey - non-empty key
 * @returns {string}
 */
function encryptColumns(cleanText, cleanKey) {
  const columns = cleanKey.length;
  let ciphertext = '';
  for (const column of columnOrder(cleanKey)) {
    for (let index = column; index < cleanText.length; index += columns) {
      ciphertext += cleanText[index];
    }
  }
  return ciphertext;
}

/**
 * @param {string} cleanCipher - ciphertext with whitespace already removed
 * @param {string} cleanKey - non-empty key
 * @returns {string}
 */
function decryptColumns(cleanCipher, cleanKey) {
  const columns = cleanKey.length;
  const length = cleanCipher.length;
  const rows = Math.ceil(length / columns);
  // Columns 0..fullColumns-1 have `rows` characters; the rest have rows - 1.
  const fullColumns = length % columns === 0 ? columns : length % columns;

  const grid = Array.from({ length: rows }, () => new Array(columns));
  let cipherIndex = 0;
  for (const column of columnOrder(cleanKey)) {
    const columnLength = column < fullColumns ? rows : rows - 1;
    for (let row = 0; row < columnLength; row++) {
      grid[row][column] = cleanCipher[cipherIndex++];
    }
  }

  let plaintext = '';
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (grid[row][column] !== undefined) plaintext += grid[row][column];
    }
  }
  return plaintext;
}

module.exports = { columnOrder, encryptColumns, decryptColumns };
