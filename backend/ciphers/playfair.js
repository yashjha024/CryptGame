/**
 * Playfair Cipher Implementation
 * Uses a 5x5 matrix built from a keyword (I/J combined)
 *
 * Conventions:
 * - Only letters are encrypted; spaces, digits and punctuation are removed and
 *   letters are uppercased. J is merged with I (both in the key and the text).
 * - Text is split into digraphs; an `X` filler is inserted between two equal
 *   letters in the same digraph, and a final `X` pads an odd length.
 * - Ciphertext is written as space-separated digraphs ("AB CD"); decryption
 *   accepts that grouped form or contiguous letters ("ABCD").
 * - Decryption returns the decrypted digraph text exactly, including filler
 *   and padding `X`s and with I for J. Fillers cannot be removed reliably
 *   (e.g. "AX" and "A" padded both encrypt from "AX"), so none are removed.
 */

const { CipherInputError } = require('./errors');

/**
 * Creates a 5x5 Playfair matrix from a keyword
 * @param {string} keyword - The keyword to build the matrix
 * @returns {Array<Array<string>>} - 5x5 matrix
 */
function createPlayfairMatrix(keyword) {
  const key = keyword.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  const seen = new Set();
  const matrix = [];
  let row = [];

  // Add keyword letters
  for (const char of key) {
    if (!seen.has(char)) {
      seen.add(char);
      row.push(char);
      if (row.length === 5) {
        matrix.push(row);
        row = [];
      }
    }
  }

  // Fill remaining with alphabet (skip J, use I instead)
  const alphabet = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';
  for (const char of alphabet) {
    if (!seen.has(char)) {
      row.push(char);
      if (row.length === 5) {
        matrix.push(row);
        row = [];
      }
    }
  }

  return matrix;
}

/**
 * Finds position of a character in the matrix
 * @param {Array<Array<string>>} matrix - The Playfair matrix
 * @param {string} char - Character to find
 * @returns {Object} - {row, col} position
 */
function findPosition(matrix, char) {
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      if (matrix[row][col] === char) {
        return { row, col };
      }
    }
  }
  return null;
}

/**
 * Preprocesses text into digraphs
 * @param {string} text - Text to preprocess
 * @returns {Array<string>} - Array of digraphs
 */
function preprocessText(text) {
  const cleaned = text.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  const digraphs = [];
  let i = 0;

  while (i < cleaned.length) {
    if (i === cleaned.length - 1) {
      // Last character, pad with X
      digraphs.push(cleaned[i] + 'X');
      break;
    }

    const char1 = cleaned[i];
    const char2 = cleaned[i + 1];

    if (char1 === char2) {
      // Insert X between repeated letters
      digraphs.push(char1 + 'X');
      i += 1;
    } else {
      digraphs.push(char1 + char2);
      i += 2;
    }
  }

  return digraphs;
}

/**
 * Encrypts a digraph using Playfair rules
 * @param {string} digraph - Two-letter pair
 * @param {Array<Array<string>>} matrix - Playfair matrix
 * @param {boolean} decrypt - If true, decrypt instead of encrypt
 * @returns {string} - Encrypted/decrypted digraph
 */
function processDigraph(digraph, matrix, decrypt = false) {
  const [char1, char2] = digraph.split('');
  const pos1 = findPosition(matrix, char1);
  const pos2 = findPosition(matrix, char2);

  if (!pos1 || !pos2) return digraph;

  const direction = decrypt ? -1 : 1;

  // Same row
  if (pos1.row === pos2.row) {
    const col1 = (pos1.col + direction + 5) % 5;
    const col2 = (pos2.col + direction + 5) % 5;
    return matrix[pos1.row][col1] + matrix[pos2.row][col2];
  }

  // Same column
  if (pos1.col === pos2.col) {
    const row1 = (pos1.row + direction + 5) % 5;
    const row2 = (pos2.row + direction + 5) % 5;
    return matrix[row1][pos1.col] + matrix[row2][pos2.col];
  }

  // Rectangle rule
  return matrix[pos1.row][pos2.col] + matrix[pos2.row][pos1.col];
}

/**
 * Encrypts text using Playfair cipher
 * @param {string} text - The text to encrypt
 * @param {string} key - The keyword
 * @param {object} options - Options for encryption
 * @returns {string} - The encrypted text
 */
function encryptPlayfair(text, key, options = {}) {
  if (typeof key !== 'string' || !/[A-Za-z]/.test(key)) {
    throw new CipherInputError('Key must contain at least one letter', 'key');
  }
  if (typeof text !== 'string' || !/[A-Za-z]/.test(text)) {
    throw new CipherInputError('Text must contain at least one letter (A-Z)');
  }

  const matrix = createPlayfairMatrix(key);
  const digraphs = preprocessText(text);
  const encrypted = digraphs.map(digraph => processDigraph(digraph, matrix, false));
  
  return encrypted.join(' ');
}

/**
 * Decrypts text using Playfair cipher
 * @param {string} text - The text to decrypt
 * @param {string} key - The keyword used for encryption
 * @param {object} options - Options for decryption
 * @returns {string} - The decrypted text
 */
function decryptPlayfair(text, key, options = {}) {
  if (typeof key !== 'string' || !/[A-Za-z]/.test(key)) {
    throw new CipherInputError('Key must contain at least one letter', 'key');
  }
  if (typeof text !== 'string') {
    throw new CipherInputError('Ciphertext must be text');
  }

  const groups = text.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (groups.length === 0) {
    throw new CipherInputError('Ciphertext must contain at least one digraph');
  }
  if (groups.some(group => /[^A-Z]/.test(group))) {
    throw new CipherInputError('Playfair ciphertext may contain only letters and spaces');
  }
  // Grouped input must not split a digraph across groups.
  if (groups.some(group => group.length % 2 !== 0)) {
    throw new CipherInputError('Playfair ciphertext must consist of complete two-letter digraphs');
  }

  const letters = groups.join('').replace(/J/g, 'I');
  const matrix = createPlayfairMatrix(key);
  const digraphs = letters.match(/../g);
  const decrypted = digraphs.map(digraph => processDigraph(digraph, matrix, true));

  // Filler and padding X's are kept (see header comment).
  return decrypted.join('');
}

module.exports = {
  name: 'playfair',
  encrypt: encryptPlayfair,
  decrypt: decryptPlayfair
};

