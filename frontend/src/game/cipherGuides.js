/**
 * Plain-language explanations of each cipher, shown in CipherQuest's field
 * notes and the Cipher Lab guide. Keys use the frontend cipher ids.
 */

export const CIPHER_GUIDES = {
  caesar: {
    name: 'Caesar shift',
    title: 'Shift every letter',
    body: 'Each letter moves the same number of places along the alphabet. With a shift of 3, A becomes D. To decode, move the letters back.',
    keyLabel: 'Shift',
    keyHint: 'A whole number, such as 3.'
  },
  polybius: {
    name: 'Polybius square',
    title: 'Letters become coordinates',
    body: 'Find each letter in the 5×5 square and write its row number, then its column number. I and J share a square, and / marks a space.',
    keyLabel: 'Key',
    keyHint: 'No key needed.'
  },
  railfence: {
    name: 'Rail fence',
    title: 'Write in a zigzag',
    body: 'Write the message diagonally down and up across the rails, then read each rail from left to right. Spaces travel with the letters.',
    keyLabel: 'Rails',
    keyHint: 'Number of rails, from 1 to 100.'
  },
  transposition: {
    name: 'Columnar transposition',
    title: 'Shuffle columns with a keyword',
    body: 'Remove the spaces and write the message in rows under the keyword. Read the columns in the alphabetical order of the keyword’s letters.',
    keyLabel: 'Keyword',
    keyHint: 'Any word, such as SECRET.'
  },
  rowColumnTransposition: {
    name: 'Row/column transposition',
    title: 'Rows in, columns out',
    body: 'Write the message in rows under the keyword’s letters, then read whole columns in alphabetical keyword order. Only the keyword’s letters count.',
    keyLabel: 'Keyword',
    keyHint: 'A word containing letters, such as CIPHER.'
  },
  monoalphabetic: {
    name: 'Substitution',
    title: 'Swap each letter',
    body: 'Every letter of the alphabet is replaced by the letter in the same position of the substitution alphabet. Everything else stays as it is.',
    keyLabel: 'Substitution alphabet',
    keyHint: 'All 26 letters, each used once.'
  },
  vigenere: {
    name: 'Vigenère',
    title: 'A shift that keeps changing',
    body: 'Each letter is shifted by the matching keyword letter (A = 0, B = 1 …). The keyword repeats along the message and only advances on letters.',
    keyLabel: 'Keyword',
    keyHint: 'A word, such as LEMON.'
  },
  playfair: {
    name: 'Playfair',
    title: 'Encrypt letters in pairs',
    body: 'Build a 5×5 square from the keyword, split the message into pairs, then swap each pair using its row, column or rectangle in the square.',
    keyLabel: 'Keyword',
    keyHint: 'A word, such as MONARCHY.'
  },
  hill: {
    name: 'Hill',
    title: 'Letters as numbers',
    body: 'Letters become numbers (A = 0). Groups of letters are multiplied by the key matrix and wrapped around the alphabet (modulo 26).',
    keyLabel: 'Key matrix',
    keyHint: 'Like 2x2:3,3,2,5 — the matrix must be invertible.'
  }
};

export const CIPHER_ORDER = [
  'caesar',
  'vigenere',
  'monoalphabetic',
  'polybius',
  'railfence',
  'transposition',
  'rowColumnTransposition',
  'playfair',
  'hill'
];

export function guideFor(cipher) {
  return CIPHER_GUIDES[cipher] || CIPHER_GUIDES.caesar;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function shiftLetter(letter, shift) {
  const index = ALPHABET.indexOf(letter);
  return ALPHABET[(((index + shift) % 26) + 26) % 26];
}

/** First two letter mappings for ciphers with a simple letter-to-letter key. */
export function exampleMapping(cipher, key) {
  if (cipher === 'caesar') {
    const shift = parseInt(key, 10);
    if (!Number.isInteger(shift)) return null;
    return [['A', shiftLetter('A', shift)], ['B', shiftLetter('B', shift)]];
  }
  if (cipher === 'monoalphabetic' && typeof key === 'string' && key.length === 26) {
    const upper = key.toUpperCase();
    return [['A', upper[0]], ['B', upper[1]]];
  }
  return null;
}
