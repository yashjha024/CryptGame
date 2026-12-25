/**
 * Columnar Transposition Cipher Implementation
 * The Columnar Transposition cipher is a form of transposition cipher
 * that arranges the plaintext in a grid and then reads off the columns
 * in a specific order determined by a keyword.
 *
 * Conventions:
 * - Whitespace is removed and letters are uppercased before encryption, so
 *   spaces and letter case are not recoverable.
 * - Every key character (including digits and punctuation) defines a column.
 *   Columns are read in alphabetical key order; repeated key characters are
 *   read left to right.
 * - No padding is added (see columnarCore.js), so decryption is exact.
 */

const { CipherInputError } = require('./errors');
const { encryptColumns, decryptColumns } = require('./columnarCore');

function cleanInputs(text, key, label) {
  if (typeof text !== 'string' || typeof key !== 'string' || !text || !key) {
    throw new CipherInputError(`Both ${label} and key are required`);
  }
  const cleanText = text.replace(/\s/g, '').toUpperCase();
  if (!cleanText) {
    throw new CipherInputError('Text must contain at least one non-space character');
  }
  const cleanKey = key.toUpperCase();
  if (!cleanKey.trim()) {
    throw new CipherInputError('Key must be a non-empty keyword', 'key');
  }
  return { cleanText, cleanKey };
}

/**
 * Encrypts text using the Columnar Transposition cipher
 * @param {string} plaintext - The text to encrypt
 * @param {string} key - The keyword to determine column order
 * @returns {string} The encrypted text
 */
function encryptColumnar(plaintext, key) {
  const { cleanText, cleanKey } = cleanInputs(plaintext, key, 'plaintext');
  return encryptColumns(cleanText, cleanKey);
}

/**
 * Decrypts text using the Columnar Transposition cipher
 * @param {string} ciphertext - The text to decrypt
 * @param {string} key - The keyword used for encryption
 * @returns {string} The decrypted text
 */
function decryptColumnar(ciphertext, key) {
  const { cleanText, cleanKey } = cleanInputs(ciphertext, key, 'ciphertext');
  return decryptColumns(cleanText, cleanKey);
}

// Export the functions for use in other modules
module.exports = {
  encrypt: encryptColumnar,
  decrypt: decryptColumnar
};
