/**
 * Monoalphabetic Substitution Cipher Implementation
 * Uses a 26-letter permutation of A-Z as the key
 *
 * Conventions: the key's Nth letter replaces the Nth letter of the alphabet
 * (key case is ignored). Letter case in the text is preserved; all other
 * characters pass through unchanged. Keys must use each letter exactly once,
 * otherwise decryption would be ambiguous.
 */

const { CipherInputError } = require('./errors');

function assertValidKey(key) {
  if (typeof key !== 'string' || !/^[A-Za-z]{26}$/.test(key) || new Set(key.toUpperCase()).size !== 26) {
    throw new CipherInputError('Key must be a 26-letter permutation of A-Z', 'key');
  }
}

/**
 * Encrypts text using Monoalphabetic substitution
 * @param {string} text - The text to encrypt
 * @param {string} key - 26-letter permutation of A-Z
 * @param {object} options - Options for encryption
 * @returns {string} - The encrypted text
 */
function encryptMonoalphabetic(text, key, options = {}) {
  if (!text) return '';
  assertValidKey(key);

  const upperKey = key.toUpperCase();
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const mapping = {};
  
  // Create mapping from alphabet to key
  for (let i = 0; i < 26; i++) {
    mapping[alphabet[i]] = upperKey[i];
    mapping[alphabet[i].toLowerCase()] = upperKey[i].toLowerCase();
  }

  let result = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (mapping[char] !== undefined) {
      result += mapping[char];
    } else {
      // Preserve non-alphabetic characters
      result += char;
    }
  }

  return result;
}

/**
 * Decrypts text using Monoalphabetic substitution
 * @param {string} text - The text to decrypt
 * @param {string} key - 26-letter permutation of A-Z used for encryption
 * @param {object} options - Options for decryption
 * @returns {string} - The decrypted text
 */
function decryptMonoalphabetic(text, key, options = {}) {
  if (!text) return '';
  assertValidKey(key);

  const upperKey = key.toUpperCase();
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const mapping = {};
  
  // Create reverse mapping from key to alphabet
  for (let i = 0; i < 26; i++) {
    mapping[upperKey[i]] = alphabet[i];
    mapping[upperKey[i].toLowerCase()] = alphabet[i].toLowerCase();
  }

  let result = '';
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (mapping[char] !== undefined) {
      result += mapping[char];
    } else {
      // Preserve non-alphabetic characters
      result += char;
    }
  }

  return result;
}

module.exports = {
  name: 'monoalphabetic',
  encrypt: encryptMonoalphabetic,
  decrypt: decryptMonoalphabetic
};

