/**
 * Row/Column Transposition Cipher Implementation
 * Classic columnar transposition using a keyword
 */

/**
 * Encrypts text using Row/Column Transposition
 * @param {string} text - The text to encrypt
 * @param {string} key - The keyword
 * @param {object} options - Options for encryption
 * @returns {string} - The encrypted text
 */
function encryptRowColumnTransposition(text, key, options = {}) {
  if (!text || !key) {
    throw new Error('Both text and key are required');
  }

  // Remove spaces and convert to uppercase
  const cleanText = text.replace(/\s/g, '').toUpperCase();
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  
  if (!cleanKey) {
    throw new Error('Key must contain at least one letter');
  }

  const keyLength = cleanKey.length;
  const numRows = Math.ceil(cleanText.length / keyLength);
  
  // Create the grid
  const grid = [];
  let textIndex = 0;
  
  for (let row = 0; row < numRows; row++) {
    grid[row] = [];
    for (let col = 0; col < keyLength; col++) {
      if (textIndex < cleanText.length) {
        grid[row][col] = cleanText[textIndex];
        textIndex++;
      } else {
        grid[row][col] = 'X'; // Padding character
      }
    }
  }
  
  // Create column order based on alphabetical order of key characters
  const keyOrder = Array.from({ length: keyLength }, (_, i) => i)
    .sort((a, b) => {
      const charA = cleanKey[a];
      const charB = cleanKey[b];
      if (charA !== charB) {
        return charA.localeCompare(charB);
      }
      // If characters are equal, maintain original order
      return a - b;
    });
  
  // Read columns in the determined order
  let ciphertext = '';
  for (const colIndex of keyOrder) {
    for (let row = 0; row < numRows; row++) {
      ciphertext += grid[row][colIndex];
    }
  }
  
  return ciphertext;
}

/**
 * Decrypts text using Row/Column Transposition
 * @param {string} text - The text to decrypt
 * @param {string} key - The keyword used for encryption
 * @param {object} options - Options for decryption
 * @returns {string} - The decrypted text
 */
function decryptRowColumnTransposition(text, key, options = {}) {
  if (!text || !key) {
    throw new Error('Both text and key are required');
  }

  const cleanCipher = text.replace(/\s/g, '').toUpperCase();
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  
  if (!cleanKey) {
    throw new Error('Key must contain at least one letter');
  }
  
  const keyLength = cleanKey.length;
  const numRows = Math.ceil(cleanCipher.length / keyLength);
  
  // Create column order based on alphabetical order of key characters
  const keyOrder = Array.from({ length: keyLength }, (_, i) => i)
    .sort((a, b) => {
      const charA = cleanKey[a];
      const charB = cleanKey[b];
      if (charA !== charB) {
        return charA.localeCompare(charB);
      }
      return a - b;
    });
  
  // Create reverse mapping to know original positions
  const reverseOrder = new Array(keyLength);
  for (let i = 0; i < keyLength; i++) {
    reverseOrder[keyOrder[i]] = i;
  }
  
  // Fill the grid column by column in the key order
  const grid = Array.from({ length: numRows }, () => new Array(keyLength));
  let cipherIndex = 0;
  
  for (const colIndex of keyOrder) {
    for (let row = 0; row < numRows; row++) {
      if (cipherIndex < cleanCipher.length) {
        grid[row][colIndex] = cleanCipher[cipherIndex];
        cipherIndex++;
      }
    }
  }
  
  // Read the grid row by row to get the original text
  let plaintext = '';
  for (let row = 0; row < numRows; row++) {
    for (let col = 0; col < keyLength; col++) {
      if (grid[row][col] && grid[row][col] !== 'X') {
        plaintext += grid[row][col];
      }
    }
  }
  
  return plaintext;
}

module.exports = {
  name: 'rowColumnTransposition',
  encrypt: encryptRowColumnTransposition,
  decrypt: decryptRowColumnTransposition
};

