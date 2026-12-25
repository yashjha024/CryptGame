/**
 * Task 2: every campaign level, built from the real level configuration, the
 * real cipher API handler (backend/lib/cipherApi.js, used by Express and the
 * Netlify Function) and the real answer comparison used by CipherGame.
 */
import { generateLevel, getKeyDisplay, getAnswerFormatNote } from '../levels';
import { buildAcceptedAnswers, isCorrectAnswer } from '../answers';

const { handleCipherRequest } = require('../../../../backend/lib/cipherApi');

function apiResult(operation, level, text) {
  const { status, body } = handleCipherRequest(operation, { text, cipher_type: level.cipher, key: level.key });
  if (status !== 200) throw new Error(`Level ${level.level} ${operation} failed: ${body.error}`);
  return body.result;
}

/** Mirrors CipherGame's loadLevel: the challenge and accepted answers a player gets. */
function playableLevel(number) {
  const level = generateLevel(number);
  const ciphertext = apiResult('encrypt', level, level.plaintext);
  const rawDecryption = level.mode === 'decrypt' ? apiResult('decrypt', level, ciphertext) : undefined;
  return {
    ...level,
    ciphertext,
    rawDecryption,
    challengeText: level.mode === 'encrypt' ? level.plaintext : ciphertext,
    acceptedAnswers: buildAcceptedAnswers({ cipher: level.cipher, mode: level.mode, plaintext: level.plaintext, ciphertext, rawDecryption })
  };
}

/** What a player who solved the level correctly would naturally type. */
function humanAnswer(level) {
  return level.mode === 'encrypt' ? level.ciphertext : level.plaintext;
}

/** Changes one meaningful character so the answer is genuinely wrong. */
function corrupt(answer) {
  const index = answer.search(/[A-Z0-9]/i);
  const replacement = answer[index].toUpperCase() === 'B' ? 'C' : 'B';
  return answer.slice(0, index) + replacement + answer.slice(index + 1);
}

const LEVELS = Array.from({ length: 15 }, (_, i) => i + 1);

const EXPECTED_CONFIG = {
  1: ['caesar', 'encrypt', '4', 10],
  2: ['caesar', 'decrypt', '5', 8],
  3: ['polybius', 'encrypt', null, 6],
  4: ['railfence', 'decrypt', '6', 4],
  5: ['transposition', 'encrypt', 'PASSWORD', 2],
  6: ['monoalphabetic', 'decrypt', 'QWERTYUIOPASDFGHJKLZXCVBNM', 1],
  7: ['vigenere', 'encrypt', 'CRYPTO', 1],
  8: ['playfair', 'decrypt', 'PASSWORD', 1],
  9: ['rowColumnTransposition', 'encrypt', 'ENCRYPT', 1],
  10: ['hill', 'decrypt', '2x2:3,3,2,5', 1],
  11: ['monoalphabetic', 'encrypt', 'ZEBRASCDFGHIJKLMNOPQTUVWXY', 1],
  12: ['vigenere', 'decrypt', 'PASSWORD', 1],
  13: ['playfair', 'encrypt', 'PASSWORD', 1],
  14: ['hill', 'decrypt', '3x3:6,24,1,13,16,10,20,17,15', 1],
  15: ['rowColumnTransposition', 'encrypt', 'ENCRYPT', 1]
};

describe('campaign level configuration', () => {
  test.each(LEVELS)('level %i has the expected cipher, mode, visible key and attempts', (number) => {
    const level = generateLevel(number);
    const [cipher, mode, key, guesses] = EXPECTED_CONFIG[number];
    expect(level.cipher).toBe(cipher);
    expect(level.mode).toBe(mode);
    expect(level.key).toBe(key);
    expect(level.guessesAllowed).toBe(guesses);
    expect(level.hints.length).toBe(number <= 6 ? 2 : 3);
    expect(level.timeLimitSec).toBe(number > 10 ? 300 : null);
    // The key the player is shown is the key the challenge uses.
    expect(getKeyDisplay(level.cipher, level.key)).toBe(cipher === 'polybius' ? 'None. Use the square below.' : key);
    expect(getAnswerFormatNote(level.cipher, level.mode)).not.toBe('');
  });

  test('levels are deterministic, including both monoalphabetic levels (6 and 11)', () => {
    for (const number of LEVELS) {
      expect(generateLevel(number)).toEqual(generateLevel(number));
    }
    const level11 = generateLevel(11);
    expect(new Set(level11.key).size).toBe(26);
    expect(level11.key).toMatch(/^[A-Z]{26}$/);
  });

  test('the shown key never reveals the answer', () => {
    for (const number of LEVELS) {
      const level = playableLevel(number);
      for (const accepted of level.acceptedAnswers) {
        expect(getKeyDisplay(level.cipher, level.key).toUpperCase()).not.toContain(accepted);
      }
    }
  });
});

describe.each(LEVELS)('level %i end to end (API + answer check)', (number) => {
  const level = playableLevel(number);

  test('challenge is built and a correct answer is accepted', () => {
    expect(level.challengeText.length).toBeGreaterThan(0);
    expect(isCorrectAnswer(humanAnswer(level), level)).toBe(true);
  });

  test('case and harmless leading, trailing and repeated whitespace are tolerated', () => {
    const answer = humanAnswer(level);
    const messy = `   ${answer.toLowerCase().replace(/ /g, '   ')}  \t`;
    expect(isCorrectAnswer(messy, level)).toBe(true);
  });

  test('genuinely incorrect answers are rejected', () => {
    const answer = humanAnswer(level);
    expect(isCorrectAnswer(corrupt(answer), level)).toBe(false);
    expect(isCorrectAnswer(answer.slice(0, -1), level)).toBe(false);
    expect(isCorrectAnswer(`${answer}Q`, level)).toBe(false);
    expect(isCorrectAnswer('', level)).toBe(false);
    expect(isCorrectAnswer('   ', level)).toBe(false);
  });
});

describe('levels 8, 10 and 14 accept the intended plaintext', () => {
  test('level 8 (Playfair): readable plaintext or the literal decryption with fillers', () => {
    const level = playableLevel(8);
    // Filler X between the doubled L, and a padding X because that makes the length odd.
    expect(level.rawDecryption).toBe('HILXLCIPHERISAPOLYGRAPHICSUBSTITUTIONCIPHERBASEDONLINEARALGEBRAX');
    expect(isCorrectAnswer('HILL CIPHER IS A POLYGRAPHIC SUBSTITUTION CIPHER BASED ON LINEAR ALGEBRA', level)).toBe(true);
    expect(isCorrectAnswer('hill cipher is a polygraphic substitution cipher based on linear algebra', level)).toBe(true);
    expect(isCorrectAnswer(level.rawDecryption, level)).toBe(true);
    // Partially removed fillers are neither accepted form.
    expect(isCorrectAnswer('HILL CIPHER IS A POLYGRAPHIC SUBSTITUTION CIPHER BASED ON LINEAR ALGEBRAX', level)).toBe(false);
    expect(isCorrectAnswer('HILXL CIPHER IS A POLYGRAPHIC SUBSTITUTION CIPHER BASED ON LINEAR ALGEBRA', level)).toBe(false);
    // Arbitrary deletion of letters is not accepted.
    expect(isCorrectAnswer('HIL CIPHER IS A POLYGRAPHIC SUBSTITUTION CIPHER BASED ON LINEAR ALGEBRA', level)).toBe(false);
    // Punctuation the cipher could not have produced is not ignored.
    expect(isCorrectAnswer('HILL CIPHER IS A POLYGRAPHIC SUBSTITUTION CIPHER BASED ON LINEAR ALGEBRA!', level)).toBe(false);
  });

  test('level 10 (Hill 2x2): readable plaintext with spaces', () => {
    const level = playableLevel(10);
    const plaintext = 'TRANSPOSITION CIPHERS REARRANGE THE POSITIONS OF CHARACTERS RATHER THAN SUBSTITUTING THEM';
    expect(level.plaintext).toBe(plaintext);
    expect(isCorrectAnswer(plaintext, level)).toBe(true);
    expect(isCorrectAnswer(plaintext.replace(/ /g, ''), level)).toBe(true);
    expect(isCorrectAnswer(plaintext.replace('THEM', 'THEN'), level)).toBe(false);
  });

  test('level 14 (Hill 3x3): readable plaintext; no padding needed', () => {
    const level = playableLevel(14);
    const plaintext = 'MODERN CRYPTOGRAPHY RELIES ON COMPUTATIONAL COMPLEXITY AND MATHEMATICAL PROBLEMS';
    expect(level.plaintext).toBe(plaintext);
    expect(isCorrectAnswer(plaintext, level)).toBe(true);
    // 72 letters fill whole 3-letter blocks, so decryption adds nothing.
    expect(level.rawDecryption).toBe(plaintext.replace(/ /g, ''));
    expect(isCorrectAnswer(`${plaintext}X`, level)).toBe(false);
  });

  test('Hill padding: a plaintext needing padding is accepted with or without the padding X', () => {
    const level = { level: 10, cipher: 'hill', mode: 'decrypt', key: '2x2:3,3,2,5', plaintext: 'THE BOX' };
    const ciphertext = apiResult('encrypt', level, level.plaintext);
    const rawDecryption = apiResult('decrypt', level, ciphertext);
    expect(rawDecryption).toBe('THEBOX'); // 6 letters -> no padding; genuine final X kept
    const odd = { ...level, plaintext: 'A BOX' }; // ABOX: 4 letters, none needed either
    const oddCipher = apiResult('encrypt', odd, odd.plaintext);
    expect(apiResult('decrypt', odd, oddCipher)).toBe('ABOX');
    const padded = { ...level, plaintext: 'FOX' }; // 3 letters -> 1 padding X
    const paddedCipher = apiResult('encrypt', padded, padded.plaintext);
    const paddedRaw = apiResult('decrypt', padded, paddedCipher);
    expect(paddedRaw).toBe('FOXX');
    const playable = {
      ...padded,
      acceptedAnswers: buildAcceptedAnswers({ cipher: 'hill', mode: 'decrypt', plaintext: 'FOX', ciphertext: paddedCipher, rawDecryption: paddedRaw })
    };
    expect(isCorrectAnswer('fox', playable)).toBe(true); // genuine trailing X kept
    expect(isCorrectAnswer('FOXX', playable)).toBe(true); // literal decryption with padding
    expect(isCorrectAnswer('FO', playable)).toBe(false);
    expect(isCorrectAnswer('FOXXX', playable)).toBe(false);
  });
});

describe('encryption levels are solvable from the shown key', () => {
  test('level 1 (Caesar shift 4) expects LIPPS', () => {
    const level = playableLevel(1);
    expect(level.acceptedAnswers).toEqual(['LIPPS']);
    expect(isCorrectAnswer('lipps', level)).toBe(true);
    expect(isCorrectAnswer('KHOOR', level)).toBe(false);
  });

  test('level 3 (Polybius) accepts spaced or grouped pairs but requires word separators', () => {
    const level = playableLevel(3);
    expect(level.ciphertext).toBe('13 42 54 35 44 34 22 42 11 35 23 54 / 24 43 / 21 45 33');
    expect(isCorrectAnswer('134254354434224211352354 / 2443 / 214533', level)).toBe(true);
    expect(isCorrectAnswer('13 42 54 35 44 34 22 42 11 35 23 54 24 43 21 45 33', level)).toBe(false);
  });

  test('level 11 (monoalphabetic) has one fixed, shown key and a deterministic answer', () => {
    const first = playableLevel(11);
    const second = playableLevel(11);
    expect(first.key).toBe('ZEBRASCDFGHIJKLMNOPQTUVWXY');
    expect(second.acceptedAnswers).toEqual(first.acceptedAnswers);
    // Hand-check the first word with the shown key: M->J, O->L, N->K, A->Z, L->I, P->M, H->D, B->E, E->A, T->Q, I->F, C->B
    expect(first.ciphertext.split(' ')[0]).toBe('JLKLZIMDZEAQFB');
  });

  test('transposition levels contain no padding X and keep genuine X letters', () => {
    const level9 = playableLevel(9); // plaintext contains "TEXT"
    expect(level9.ciphertext.replace(/[^X]/g, '').length).toBe(level9.plaintext.replace(/[^X]/g, '').length);
    expect(level9.ciphertext.length).toBe(level9.plaintext.replace(/\s/g, '').length);
  });
});
