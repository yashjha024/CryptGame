/**
 * Vigenère (Polyalphabetic) Cipher Implementation
 * Uses a repeating keyword for encryption/decryption
 */

/**
 * Encrypts text using Vigenère cipher
 * @param {string} text - The text to encrypt
 * @param {string} key - The keyword
 * @param {object} options - Options for encryption
 * @returns {string} - The encrypted text
 */
function encryptVigenere(text, key, options = {}) {
  if (!text || !key) return '';
  
  const keepNonAlpha = options.keepNonAlpha !== false;
  const keyUpper = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!keyUpper) {
    throw new Error('Key must contain at least one letter');
  }

  let result = '';
  let keyIndex = 0;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    
    if (char >= 'A' && char <= 'Z') {
      const textNum = char.charCodeAt(0) - 65;
      const keyNum = keyUpper[keyIndex % keyUpper.length].charCodeAt(0) - 65;
      const encryptedNum = (textNum + keyNum) % 26;
      result += String.fromCharCode(encryptedNum + 65);
      keyIndex++;
    } else if (char >= 'a' && char <= 'z') {
      const textNum = char.charCodeAt(0) - 97;
      const keyNum = keyUpper[keyIndex % keyUpper.length].charCodeAt(0) - 65;
      const encryptedNum = (textNum + keyNum) % 26;
      result += String.fromCharCode(encryptedNum + 97);
      keyIndex++;
    } else {
      // Non-alphabetic character
      if (keepNonAlpha) {
        result += char;
      }
    }
  }

  return result;
}

/**
 * Decrypts text using Vigenère cipher
 * @param {string} text - The text to decrypt
 * @param {string} key - The keyword used for encryption
 * @param {object} options - Options for decryption
 * @returns {string} - The decrypted text
 */
function decryptVigenere(text, key, options = {}) {
  if (!text || !key) return '';
  
  const keepNonAlpha = options.keepNonAlpha !== false;
  const keyUpper = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!keyUpper) {
    throw new Error('Key must contain at least one letter');
  }

  let result = '';
  let keyIndex = 0;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    
    if (char >= 'A' && char <= 'Z') {
      const textNum = char.charCodeAt(0) - 65;
      const keyNum = keyUpper[keyIndex % keyUpper.length].charCodeAt(0) - 65;
      const decryptedNum = (textNum - keyNum + 26) % 26;
      result += String.fromCharCode(decryptedNum + 65);
      keyIndex++;
    } else if (char >= 'a' && char <= 'z') {
      const textNum = char.charCodeAt(0) - 97;
      const keyNum = keyUpper[keyIndex % keyUpper.length].charCodeAt(0) - 65;
      const decryptedNum = (textNum - keyNum + 26) % 26;
      result += String.fromCharCode(decryptedNum + 97);
      keyIndex++;
    } else {
      // Non-alphabetic character
      if (keepNonAlpha) {
        result += char;
      }
    }
  }

  return result;
}

module.exports = {
  name: 'vigenere',
  encrypt: encryptVigenere,
  decrypt: decryptVigenere
};

