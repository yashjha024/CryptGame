/**
 * Task 2 (gameplay & cipher correctness) regression tests for the cipher
 * modules and their mapping to API responses.
 */
const transposition = require('../ciphers/transposition');
const rowColumn = require('../ciphers/rowColumnTransposition');
const railFence = require('../ciphers/railFence');
const hill = require('../ciphers/hill');
const playfair = require('../ciphers/playfair');
const polybius = require('../ciphers/polybius');
const monoalphabetic = require('../ciphers/monoalphabetic');
const caesar = require('../ciphers/caesar');
const vigenere = require('../ciphers/vigenere');
const { CipherInputError } = require('../ciphers/errors');
const { handleCipherRequest, ERROR_CODES } = require('../lib/cipherApi');

const api = (operation, body) => handleCipherRequest(operation, body, { logger: () => {} });

describe.each([
  ['transposition', transposition],
  ['rowColumnTransposition', rowColumn]
])('%s (columnar, no padding)', (name, cipher) => {
  test.each([
    ['TEXT', 'KEY'],
    ['THEFOXSIX', 'KEY'],
    ['XXXX', 'KEY'],
    ['BOX', 'KEY'],
    ['AX', 'KEY'],
    ['ATTACKATDAWN', 'SECRET'],
    ['A', 'LONGERKEY'],
    ['ABCDEFGHIJ', 'ZEBRA'],
    ['ABCDEFGHIJK', 'ZEBRA'],
    ['ABCDEFGHIJKLM', 'ZEBRA']
  ])('round trip %p with key %p keeps every character, including X', (text, key) => {
    const encrypted = cipher.encrypt(text, key);
    expect(encrypted).toHaveLength(text.length); // nothing added
    expect(cipher.decrypt(encrypted, key)).toBe(text);
  });

  test('whitespace is removed and letters uppercased (documented convention)', () => {
    expect(cipher.decrypt(cipher.encrypt('the fox, six!', 'KEY'), 'KEY')).toBe('THEFOX,SIX!');
  });

  test('repeated key letters are read left to right', () => {
    // Key "SEE": E(1), E(2), S(0) -> columns 1, 2, 0
    expect(cipher.encrypt('ABCDEF', 'SEE')).toBe('BECFAD');
    expect(cipher.decrypt('BECFAD', 'SEE')).toBe('ABCDEF');
  });

  test('legacy X-padded ciphertext keeps its padding instead of deleting real text', () => {
    // Old format: HELLO + X under KEY -> "EOHLLX"
    expect(cipher.decrypt('EOHLLX', 'KEY')).toBe('HELLOX');
  });

  test('empty and whitespace-only text is rejected with an input error', () => {
    expect(() => cipher.encrypt('   ', 'KEY')).toThrow(CipherInputError);
    expect(() => cipher.decrypt(' \n ', 'KEY')).toThrow(CipherInputError);
    expect(() => cipher.encrypt('', 'KEY')).toThrow(CipherInputError);
  });
});

describe('transposition-specific key handling', () => {
  test('transposition uses every key character; row/column uses only key letters', () => {
    expect(transposition.decrypt(transposition.encrypt('HELLOWORLD', 'K3Y'), 'K3Y')).toBe('HELLOWORLD');
    expect(rowColumn.encrypt('HELLOWORLD', 'K-E-Y')).toBe(rowColumn.encrypt('HELLOWORLD', 'KEY'));
    expect(() => rowColumn.encrypt('HELLO', '123')).toThrow('Key must contain at least one letter');
  });
});

describe('Rail Fence', () => {
  test.each([
    ['TEXT BOX XX', 3],
    ['WEAREDISCOVEREDFLEEATONCE', 3],
    ['AB', 2],
    ['HELLO', 4],
    ['   ', 2]
  ])('round trip %p with %p rails', (text, rails) => {
    expect(railFence.decrypt(railFence.encrypt(text, rails), rails)).toBe(text);
  });

  test('rails >= text length is the identity (each character on its own rail)', () => {
    expect(railFence.encrypt('ABC', 5)).toBe('ABC');
  });

  test('Task 1 API key validation is preserved', () => {
    expect(api('encrypt', { text: 'HELLO', cipher_type: 'railfence', key: 'abc' }).body.code).toBe(ERROR_CODES.INVALID_KEY);
    expect(api('encrypt', { text: 'HELLO', cipher_type: 'railfence', key: 101 }).body.code).toBe(ERROR_CODES.INVALID_KEY);
  });
});

describe('Hill', () => {
  const key2 = '2x2:3,3,2,5';
  const key3 = '3x3:6,24,1,13,16,10,20,17,15';

  test('plaintext ending in X keeps its X (BOX no longer becomes BO)', () => {
    expect(hill.decrypt(hill.encrypt('BOX', key2), key2)).toBe('BOXX'); // BOX + 1 padding X
    expect(hill.decrypt(hill.encrypt('AX', key2), key2)).toBe('AX'); // even length: no padding
    expect(hill.decrypt(hill.encrypt('FOX', key3), key3)).toBe('FOX');
  });

  test('padding is added only to complete the last block and is returned, never stripped', () => {
    expect(hill.encrypt('HELLO', key2)).toHaveLength(6);
    expect(hill.decrypt(hill.encrypt('HELLO', key2), key2)).toBe('HELLOX');
    expect(hill.decrypt(hill.encrypt('HELLOWORLD', key3), key3)).toBe('HELLOWORLDXX');
  });

  test('key prefix is case-insensitive and tolerates spaces', () => {
    expect(hill.encrypt('HELLO', '2X2:3,3,2,5')).toBe(hill.encrypt('HELLO', key2));
    expect(hill.encrypt('HELLO', ' 2x2 : 3, 3, 2, 5 ')).toBe(hill.encrypt('HELLO', key2));
    expect(hill.encrypt('HELLO', '3X3:6,24,1,13,16,10,20,17,15')).toBe(hill.encrypt('HELLO', key3));
  });

  test('matrix entries are reduced modulo 26', () => {
    expect(hill.encrypt('HELLO', '2x2:29,3,28,-21')).toBe(hill.encrypt('HELLO', key2));
  });

  test.each([
    ['INVALID', 'Invalid key format'],
    ['2x2:1,2,3', '2x2 matrix requires 4 numbers'],
    ['3x3:1,2,3,4', '3x3 matrix requires 9 numbers'],
    ['4x4:1,2,3,4', 'Matrix size must be 2x2 or 3x3'],
    ['2x2:a,b,c,d', 'entries must be whole numbers'],
    ['2x2:1.5,2,3,4', 'entries must be whole numbers'],
    ['2x2:2,4,2,4', 'Key matrix is not invertible modulo 26'],
    ['2x2:2,0,0,1', 'Key matrix is not invertible modulo 26'] // det 2 shares a factor with 26
  ])('rejects key %p', (key, message) => {
    expect(() => hill.encrypt('HELLO', key)).toThrow(CipherInputError);
    expect(() => hill.encrypt('HELLO', key)).toThrow(message);
  });

  test('ciphertext must be whole blocks of letters', () => {
    expect(() => hill.decrypt('ABC', key2)).toThrow('multiple of 2 letters');
    expect(() => hill.decrypt('ABCD', key3)).toThrow('multiple of 3 letters');
    expect(() => hill.decrypt('123', key2)).toThrow('at least one letter');
  });

  test('API maps Hill input errors to safe 400 responses', () => {
    expect(api('encrypt', { text: 'HI', cipher_type: 'hill', key: '2X2:3,3,2,5' }).status).toBe(200);
    const bad = api('decrypt', { text: 'ABC', cipher_type: 'hill', key: key2 });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe(ERROR_CODES.INVALID_TEXT);
    const singular = api('encrypt', { text: 'HI', cipher_type: 'hill', key: '2x2:2,4,2,4' });
    expect(singular.body).toEqual({
      success: false,
      error: 'Hill key matrix must be invertible modulo 26',
      code: ERROR_CODES.INVALID_KEY
    });
  });
});

describe('Playfair', () => {
  test('grouped and contiguous ciphertext decrypt identically', () => {
    const grouped = playfair.encrypt('HELLO WORLD', 'KEY');
    expect(grouped).toMatch(/^([A-Z]{2} )*[A-Z]{2}$/);
    const contiguous = grouped.replace(/ /g, '');
    expect(playfair.decrypt(contiguous, 'KEY')).toBe(playfair.decrypt(grouped, 'KEY'));
    expect(playfair.decrypt(contiguous.toLowerCase(), 'KEY')).toBe(playfair.decrypt(grouped, 'KEY'));
  });

  test('fillers are inserted between doubled letters and kept on decryption', () => {
    expect(playfair.decrypt(playfair.encrypt('HELLO', 'KEY'), 'KEY')).toBe('HELXLO');
    expect(playfair.decrypt(playfair.encrypt('BALLOON', 'MONARCHY'), 'MONARCHY')).toBe('BALXLOON');
  });

  test('odd-length padding is kept; genuine trailing X is no longer deleted', () => {
    expect(playfair.decrypt(playfair.encrypt('BOX', 'KEY'), 'KEY')).toBe('BOXX');
    expect(playfair.decrypt(playfair.encrypt('AX', 'KEY'), 'KEY')).toBe('AX');
  });

  test('J is merged with I (established convention)', () => {
    expect(playfair.decrypt(playfair.encrypt('JUMP', 'KEY'), 'KEY')).toBe('IUMP');
  });

  test('a doubled X still round-trips', () => {
    expect(playfair.decrypt(playfair.encrypt('XX', 'KEY'), 'KEY')).toBe('XXXX');
  });

  test.each([
    ['ABC', 'complete two-letter digraphs'],
    ['AB C', 'complete two-letter digraphs'],
    ['ABC D', 'complete two-letter digraphs'],
    ['12 34', 'only letters and spaces'],
    ['AB-CD', 'only letters and spaces'],
    ['   ', 'at least one digraph']
  ])('malformed ciphertext %p gives an explicit error instead of an empty result', (text, message) => {
    expect(() => playfair.decrypt(text, 'KEY')).toThrow(CipherInputError);
    expect(() => playfair.decrypt(text, 'KEY')).toThrow(message);
  });

  test('text without letters is rejected', () => {
    expect(() => playfair.encrypt('123 !!', 'KEY')).toThrow('at least one letter');
  });

  test('API returns 400 for malformed Playfair ciphertext', () => {
    const res = api('decrypt', { text: 'ABC', cipher_type: 'playfair', key: 'KEY' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe(ERROR_CODES.INVALID_TEXT);
  });
});

describe('Polybius', () => {
  test('established coordinate format is unchanged', () => {
    expect(polybius.encrypt('HELLO')).toBe('23 15 31 31 34');
    expect(polybius.encrypt('HI THERE')).toBe('23 24 / 44 23 15 42 15');
    expect(polybius.encrypt('TEST 123!')).toBe('44 15 43 44 / 1 2 3 !');
  });

  test('round trips supported input; I and J share 24', () => {
    expect(polybius.decrypt(polybius.encrypt('CRYPTOGRAPHY IS FUN'))).toBe('CRYPTOGRAPHY IS FUN');
    expect(polybius.decrypt(polybius.encrypt('hello'))).toBe('HELLO');
    expect(polybius.decrypt(polybius.encrypt('JAM'))).toBe('IAM');
    expect(polybius.decrypt(polybius.encrypt('TEST 123!'))).toBe('TEST 123!');
  });

  test('grouped coordinates and extra separators are accepted', () => {
    expect(polybius.decrypt('2315313134')).toBe('HELLO');
    expect(polybius.decrypt('2324 / 4423154215')).toBe('HI THERE');
    expect(polybius.decrypt('23  15   31 31 34')).toBe('HELLO');
  });

  test.each([
    ['16', 'Invalid Polybius coordinates'],
    ['60 11', 'Invalid Polybius coordinates'],
    ['231', 'Invalid Polybius coordinates'],
    ['23 99', 'Invalid Polybius coordinates'],
    ['AB 11', 'must not contain letters'],
    ['   ', 'must contain coordinates']
  ])('malformed ciphertext %p is rejected', (text, message) => {
    expect(() => polybius.decrypt(text)).toThrow(CipherInputError);
    expect(() => polybius.decrypt(text)).toThrow(message);
  });

  test('API returns a useful 400 for malformed coordinates', () => {
    const res = api('decrypt', { text: '23 16', cipher_type: 'polybius' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid Polybius coordinates "16"/);
  });
});

describe('Monoalphabetic', () => {
  const key = 'QWERTYUIOPASDFGHJKLZXCVBNM';

  test('substitution maps A..Z to the key and back, preserving case and other characters', () => {
    expect(monoalphabetic.encrypt('Hello, World! X', key)).toBe('Itssg, Vgksr! B');
    expect(monoalphabetic.decrypt('Itssg, Vgksr! B', key)).toBe('Hello, World! X');
  });

  test('lowercase keys behave like uppercase keys', () => {
    expect(monoalphabetic.encrypt('HELLO', key.toLowerCase())).toBe(monoalphabetic.encrypt('HELLO', key));
  });

  test.each([
    ['A'.repeat(26)],
    ['QWERTYUIOPASDFGHJKLZXCVBN'],
    ['QWERTYUIOPASDFGHJKLZXCVBNMA'],
    ['QWERTYUIOPASDFGHJKLZXCVBN1'],
    ['QWERTYUIOPASDFGHJKLZXCVBNQ']
  ])('module rejects invalid key %p, agreeing with the API validator', (badKey) => {
    expect(() => monoalphabetic.encrypt('HELLO', badKey)).toThrow(CipherInputError);
    expect(api('encrypt', { text: 'HELLO', cipher_type: 'monoalphabetic', key: badKey }).body.code).toBe(ERROR_CODES.INVALID_KEY);
  });
});

describe('remaining ciphers keep their behaviour', () => {
  test('Caesar and Vigenère round trips preserve case, punctuation and X', () => {
    expect(caesar.decrypt(caesar.encrypt('Box, Text & Six!', 7), 7)).toBe('Box, Text & Six!');
    expect(vigenere.decrypt(vigenere.encrypt('Box, Text & Six!', 'LEMON'), 'LEMON')).toBe('Box, Text & Six!');
  });
});

describe('cipher input errors never leak internals', () => {
  test('non-input exceptions are still generic 500s', () => {
    const original = caesar.encrypt;
    caesar.encrypt = () => { throw new TypeError('internal detail'); };
    try {
      const res = api('encrypt', { text: 'HI', cipher_type: 'caesar', key: '1' });
      expect(res.status).toBe(500);
      expect(JSON.stringify(res.body)).not.toContain('internal detail');
    } finally {
      caesar.encrypt = original;
    }
  });
});
