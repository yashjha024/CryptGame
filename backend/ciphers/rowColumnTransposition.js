/**
 * Row/Column Transposition Cipher Implementation
 * Classic columnar transposition using a keyword
 *
 * Conventions (differences from transposition.js are deliberate):
 * - Only the letters of the key are used; digits, spaces and punctuation in the
 *   key are ignored. The key must contain at least one letter.
 * - Whitespace is removed and letters are uppercased, so spaces and letter case
 *   are not recoverable.
 * - Columns are read in alphabetical key order; repeated key letters are read
 *   left to right.
 * - No padding is added (see columnarCore.js), so decryption is exact.
 */

const { CipherInputError } = require('./errors');
const { encryptColumns, decryptColumns } = require('./columnarCore');

function cleanInputs(text, key) {
  if (typeof text !== 'string' || typeof key !== 'string' || !text || !key) {
    throw new CipherInputError('Both text and key are required');
  }
  const cleanText = text.replace(/\s/g, '').toUpperCase();
  if (!cleanText) {
    throw new CipherInputError('Text must contain at least one non-space character');
  }
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleanKey) {
    throw new CipherInputError('Key must contain at least one letter', 'key');
  }
  return { cleanText, cleanKey };
}

/**
 * Encrypts text using Row/Column Transposition
 * @param {string} text - The text to encrypt
 * @param {string} key - The keyword
 * @returns {string} - The encrypted text
 */
function encryptRowColumnTransposition(text, key) {
  const { cleanText, cleanKey } = cleanInputs(text, key);
  return encryptColumns(cleanText, cleanKey);
}

/**
 * Decrypts text using Row/Column Transposition
 * @param {string} text - The text to decrypt
 * @param {string} key - The keyword used for encryption
 * @returns {string} - The decrypted text
 */
function decryptRowColumnTransposition(text, key) {
  const { cleanText, cleanKey } = cleanInputs(text, key);
  return decryptColumns(cleanText, cleanKey);
}

module.exports = {
  name: 'rowColumnTransposition',
  encrypt: encryptRowColumnTransposition,
  decrypt: decryptRowColumnTransposition
};
