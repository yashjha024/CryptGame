/**
 * Hill Cipher Implementation
 * Supports 2x2 and 3x3 key matrices
 *
 * Conventions:
 * - Only the letters A-Z are encrypted; spaces, digits and punctuation are
 *   removed and letters are uppercased, so they are not recoverable.
 * - Padding: when the letter count is not a multiple of the matrix size n,
 *   the text is padded with `X` to complete the last block (at most n - 1).
 *   The ciphertext does not record the original length, so decryption cannot
 *   tell padding from a genuine trailing `X` (e.g. "BOX"). Decryption therefore
 *   returns every decrypted letter, including any padding, and never strips
 *   characters. Callers that know the original message decide how to treat
 *   trailing padding (the campaign accepts it explicitly).
 * - Keys look like "2x2:a,b,c,d" or "3x3:a,...,i" (prefix case-insensitive),
 *   with whole-number entries (reduced modulo 26), and must be invertible
 *   modulo 26.
 */

const { CipherInputError } = require('./errors');

/**
 * Calculates modular inverse of a number modulo 26
 * @param {number} a - Number to find inverse for
 * @param {number} m - Modulus (26)
 * @returns {number} - Modular inverse or null if doesn't exist
 */
function modInverse(a, m = 26) {
  a = ((a % m) + m) % m;
  for (let x = 1; x < m; x++) {
    if ((a * x) % m === 1) {
      return x;
    }
  }
  return null;
}

/**
 * Calculates determinant of a 2x2 matrix modulo 26
 * @param {Array<Array<number>>} matrix - 2x2 matrix
 * @returns {number} - Determinant mod 26
 */
function determinant2x2(matrix) {
  return ((matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0]) % 26 + 26) % 26;
}

/**
 * Calculates determinant of a 3x3 matrix modulo 26
 * @param {Array<Array<number>>} matrix - 3x3 matrix
 * @returns {number} - Determinant mod 26
 */
function determinant3x3(matrix) {
  const a = matrix[0][0];
  const b = matrix[0][1];
  const c = matrix[0][2];
  const d = matrix[1][0];
  const e = matrix[1][1];
  const f = matrix[1][2];
  const g = matrix[2][0];
  const h = matrix[2][1];
  const i = matrix[2][2];

  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return ((det % 26) + 26) % 26;
}

/**
 * Calculates adjugate (adjoint) of a 2x2 matrix
 * @param {Array<Array<number>>} matrix - 2x2 matrix
 * @returns {Array<Array<number>>} - Adjugate matrix
 */
function adjugate2x2(matrix) {
  return [
    [matrix[1][1], -matrix[0][1]],
    [-matrix[1][0], matrix[0][0]]
  ];
}

/**
 * Calculates adjugate of a 3x3 matrix
 * @param {Array<Array<number>>} matrix - 3x3 matrix
 * @returns {Array<Array<number>>} - Adjugate matrix
 */
function adjugate3x3(matrix) {
  const a = matrix[0][0], b = matrix[0][1], c = matrix[0][2];
  const d = matrix[1][0], e = matrix[1][1], f = matrix[1][2];
  const g = matrix[2][0], h = matrix[2][1], i = matrix[2][2];

  return [
    [((e * i - f * h) % 26 + 26) % 26, ((-(b * i - c * h)) % 26 + 26) % 26, ((b * f - c * e) % 26 + 26) % 26],
    [((-(d * i - f * g)) % 26 + 26) % 26, ((a * i - c * g) % 26 + 26) % 26, ((-(a * f - c * d)) % 26 + 26) % 26],
    [((d * h - e * g) % 26 + 26) % 26, ((-(a * h - b * g)) % 26 + 26) % 26, ((a * e - b * d) % 26 + 26) % 26]
  ];
}

/**
 * Parses key string into matrix
 * @param {string} key - Key string (e.g., "2x2:1,2,3,4" or "3x3:1,2,3,4,5,6,7,8,9")
 * @returns {Array<Array<number>>} - Key matrix
 */
function parseKey(key) {
  if (typeof key !== 'string') {
    throw new CipherInputError('Invalid key format. Use "2x2:1,2,3,4" or "3x3:1,2,3,4,5,6,7,8,9"', 'key');
  }
  const parts = key.split(':');
  if (parts.length !== 2) {
    throw new CipherInputError('Invalid key format. Use "2x2:1,2,3,4" or "3x3:1,2,3,4,5,6,7,8,9"', 'key');
  }

  const size = parts[0].trim().toLowerCase();
  const entries = parts[1].split(',').map(n => n.trim());
  if (!entries.every(n => /^-?\d{1,6}$/.test(n))) {
    throw new CipherInputError('Hill key matrix entries must be whole numbers', 'key');
  }
  // Reduce modulo 26 so all later arithmetic works on 0..25.
  const nums = entries.map(n => ((parseInt(n, 10) % 26) + 26) % 26);

  if (size === '2x2') {
    if (nums.length !== 4) throw new CipherInputError('2x2 matrix requires 4 numbers', 'key');
    return [[nums[0], nums[1]], [nums[2], nums[3]]];
  } else if (size === '3x3') {
    if (nums.length !== 9) throw new CipherInputError('3x3 matrix requires 9 numbers', 'key');
    return [
      [nums[0], nums[1], nums[2]],
      [nums[3], nums[4], nums[5]],
      [nums[6], nums[7], nums[8]]
    ];
  }

  throw new CipherInputError('Matrix size must be 2x2 or 3x3', 'key');
}

/**
 * Validates that key matrix is invertible mod 26
 * @param {Array<Array<number>>} matrix - Key matrix
 * @returns {boolean} - True if invertible
 */
function isInvertible(matrix) {
  const n = matrix.length;
  let det;
  
  if (n === 2) {
    det = determinant2x2(matrix);
  } else if (n === 3) {
    det = determinant3x3(matrix);
  } else {
    return false;
  }

  // Check gcd(det, 26) = 1
  return modInverse(det, 26) !== null;
}

/**
 * Matrix multiplication modulo 26
 * @param {Array<Array<number>>} matrix - Key matrix
 * @param {Array<number>} vector - Input vector
 * @returns {Array<number>} - Result vector
 */
function matrixMultiply(matrix, vector) {
  const result = [];
  for (let i = 0; i < matrix.length; i++) {
    let sum = 0;
    for (let j = 0; j < vector.length; j++) {
      sum += matrix[i][j] * vector[j];
    }
    result.push(((sum % 26) + 26) % 26);
  }
  return result;
}

/**
 * Encrypts text using Hill cipher
 * @param {string} text - The text to encrypt
 * @param {string} key - Key matrix string
 * @param {object} options - Options for encryption
 * @returns {string} - The encrypted text
 */
function encryptHill(text, key, options = {}) {
  const keyMatrix = parseKey(key);
  if (!isInvertible(keyMatrix)) {
    throw new CipherInputError('Key matrix is not invertible modulo 26', 'key');
  }

  const cleaned = String(text).toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleaned) {
    throw new CipherInputError('Text must contain at least one letter (A-Z)');
  }
  const n = keyMatrix.length;
  const result = [];

  // Pad if necessary
  let padded = cleaned;
  while (padded.length % n !== 0) {
    padded += 'X';
  }

  for (let i = 0; i < padded.length; i += n) {
    const block = padded.slice(i, i + n);
    const vector = block.split('').map(c => c.charCodeAt(0) - 65);
    const encrypted = matrixMultiply(keyMatrix, vector);
    result.push(...encrypted.map(n => String.fromCharCode(n + 65)));
  }

  return result.join('');
}

/**
 * Decrypts text using Hill cipher
 * @param {string} text - The text to decrypt
 * @param {string} key - Key matrix string used for encryption
 * @param {object} options - Options for decryption
 * @returns {string} - The decrypted text
 */
function decryptHill(text, key, options = {}) {
  const keyMatrix = parseKey(key);
  if (!isInvertible(keyMatrix)) {
    throw new CipherInputError('Key matrix is not invertible modulo 26', 'key');
  }

  const n = keyMatrix.length;
  let det;
  let adj;

  if (n === 2) {
    det = determinant2x2(keyMatrix);
    adj = adjugate2x2(keyMatrix);
  } else {
    det = determinant3x3(keyMatrix);
    adj = adjugate3x3(keyMatrix);
  }

  const detInv = modInverse(det, 26);
  if (!detInv) {
    throw new CipherInputError('Key matrix is not invertible modulo 26', 'key');
  }

  // Calculate inverse matrix: adj * detInv mod 26
  const invMatrix = adj.map(row =>
    row.map(val => ((val * detInv) % 26 + 26) % 26)
  );

  const cleaned = String(text).toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleaned) {
    throw new CipherInputError('Ciphertext must contain at least one letter (A-Z)');
  }
  if (cleaned.length % n !== 0) {
    throw new CipherInputError(`Hill ciphertext must contain a multiple of ${n} letters for a ${n}x${n} key`);
  }
  const result = [];

  for (let i = 0; i < cleaned.length; i += n) {
    const block = cleaned.slice(i, i + n);
    const vector = block.split('').map(c => c.charCodeAt(0) - 65);
    const decrypted = matrixMultiply(invMatrix, vector);
    result.push(...decrypted.map(n => String.fromCharCode(n + 65)));
  }

  // Padding is kept: it cannot be distinguished from genuine trailing X's.
  return result.join('');
}

module.exports = {
  name: 'hill',
  encrypt: encryptHill,
  decrypt: decryptHill
};

