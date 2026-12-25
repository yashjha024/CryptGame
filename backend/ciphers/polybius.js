/**
 * Polybius Square Cipher Implementation
 * The Polybius cipher uses a 5x5 grid to encode letters into pairs of numbers.
 * Letters I and J share the same position (2,4) in the traditional implementation.
 *
 * Format: each letter becomes a "row column" digit pair (e.g. H = 23); tokens
 * are separated by spaces and a space in the text becomes "/". Letters are
 * uppercased and J decrypts as I. Other characters (digits, punctuation) pass
 * through as their own token, so a lone digit token is plaintext, not a
 * coordinate. Decryption also accepts grouped pairs ("2315" = HE) and rejects
 * coordinates outside 1-5 or with an odd number of digits.
 */

const { CipherInputError } = require('./errors');

/**
 * Creates a standard Polybius square (5x5 grid)
 * @returns {Object} - Object with char-to-coordinates and coordinates-to-char mappings
 */
function createPolybiusSquare() {
    const alphabet = 'ABCDEFGHIKLMNOPQRSTUVWXYZ'; // Note: J is omitted, I/J share position
    const charToCoords = {};
    const coordsToChar = {};
    
    let index = 0;
    for (let row = 1; row <= 5; row++) {
        for (let col = 1; col <= 5; col++) {
            const char = alphabet[index];
            const coords = `${row}${col}`;
            
            charToCoords[char] = coords;
            coordsToChar[coords] = char;
            
            // Handle I/J sharing the same position
            if (char === 'I') {
                charToCoords['J'] = coords;
            }
            
            index++;
        }
    }
    
    return { charToCoords, coordsToChar };
}

/**
 * Encrypts text using the Polybius cipher
 * @param {string} text - The text to encrypt
 * @returns {string} - The encrypted text as pairs of numbers
 */
function encryptPolybius(text) {
    if (!text) return '';
    
    const { charToCoords } = createPolybiusSquare();
    let result = '';
    
    for (let i = 0; i < text.length; i++) {
        const char = text[i].toUpperCase();
        
        if (charToCoords[char]) {
            result += charToCoords[char];
            if (i < text.length - 1) {
                result += ' '; // Space between coordinate pairs
            }
        } else if (char === ' ') {
            result += '/ '; // Forward slash for spaces
        } else {
            // Non-alphabetic characters are preserved
            result += char;
            if (i < text.length - 1) {
                result += ' ';
            }
        }
    }
    
    return result.trim();
}

/**
 * Decrypts text using the Polybius cipher
 * @param {string} ciphertext - The encrypted text (pairs of numbers)
 * @returns {string} - The decrypted text
 */
function decryptPolybius(ciphertext) {
    if (!ciphertext) return '';

    const { coordsToChar } = createPolybiusSquare();
    // Tokens are separated by spaces; repeated spaces are tolerated.
    const tokens = ciphertext.split(' ').filter(token => token !== '');
    if (tokens.length === 0) {
        throw new CipherInputError('Polybius ciphertext must contain coordinates');
    }
    let result = '';

    for (const token of tokens) {
        if (token === '/') {
            result += ' '; // Forward slash represents space
        } else if (/^\d{2,}$/.test(token)) {
            // One coordinate pair ("23") or several grouped pairs ("2315").
            if (!/^[1-5]+$/.test(token) || token.length % 2 !== 0) {
                throw new CipherInputError(
                    `Invalid Polybius coordinates "${token.slice(0, 12)}": use pairs of digits 1-5 (row then column)`
                );
            }
            for (let i = 0; i < token.length; i += 2) {
                result += coordsToChar[token.slice(i, i + 2)];
            }
        } else if (/[A-Za-z]/.test(token)) {
            throw new CipherInputError('Polybius ciphertext must not contain letters');
        } else {
            // Single digits and punctuation were passed through by encryption.
            result += token;
        }
    }

    return result;
}

module.exports = {
    encrypt: encryptPolybius,
    decrypt: decryptPolybius,
    createPolybiusSquare
};
