import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  generateLevel,
  getKeyDisplay,
  getModeInstruction,
  getAnswerFormatNote
} from '../game/levels';
import { buildAcceptedAnswers, isCorrectAnswer } from '../game/answers';
import { guideFor, shiftLetter } from '../game/cipherGuides';
import { Button, Dialog } from './Shell';
import { usesKeyboard } from '../hooks/motion';

const API_BASE = process.env.REACT_APP_API_URL || '';
const TOTAL_LEVELS = 15;
const SERVICE_UNAVAILABLE = 'The cipher service could not be reached. Please try again.';

async function callCipherApi(operation, level, text) {
  let response;
  try {
    response = await fetch(`${API_BASE}/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, cipher_type: level.cipher, key: level.key })
    });
  } catch (e) {
    throw new Error(SERVICE_UNAVAILABLE);
  }
  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    // Non-JSON response (e.g. a platform error page); handled below.
  }
  if (!response.ok || !data || typeof data.result !== 'string') {
    throw new Error((data && data.error) || SERVICE_UNAVAILABLE);
  }
  return data.result;
}

function computeScore({ level, guessesLeft, guessesAllowed, hintsUsed, elapsedSeconds }) {
  const base = 100 * level;
  const guessFactor = guessesLeft / guessesAllowed;
  const hintPenalty = Math.max(0.5, 1 - 0.2 * hintsUsed);
  const timeFactor = elapsedSeconds ? Math.max(0.5, 1.5 - elapsedSeconds / 60) : 1;
  return Math.round(base * guessFactor * hintPenalty * timeFactor);
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem('cipherGameProgress'));
    // Anything without a real level number is damaged, so start afresh.
    if (Number.isInteger(saved?.highestLevel)) return saved;
  } catch (e) {
    console.error('Failed to load progress:', e);
  }
  return { highestLevel: 1, scores: {}, totalScore: 0 };
}

function saveProgress(progress) {
  try {
    localStorage.setItem('cipherGameProgress', JSON.stringify(progress));
  } catch (e) {
    console.error('Failed to save progress:', e);
  }
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function attemptsText(left, allowed) {
  return `${left} of ${allowed} ${allowed === 1 ? 'attempt' : 'attempts'} left`;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const POLYBIUS_ROWS = ['ABCDE', 'FGHIK', 'LMNOP', 'QRSTU', 'VWXYZ'];

/** Every letter with the key letter it is swapped for. */
function LetterPairs({ to }) {
  return (
    <>
      <p className="aid-note">Original letters are on top. Code letters are below, in colour.</p>
      <div className="pairs" aria-hidden="true">
        {ALPHABET.split('').map((letter, index) => (
          <div key={letter}>
            <span>{letter}</span>
            <b>{to[index]}</b>
          </div>
        ))}
      </div>
      <p className="visually-hidden">
        {ALPHABET.split('').map((letter, index) => `${letter} becomes ${to[index]}`).join(', ')}
      </p>
    </>
  );
}

/** The key, plus a visual aid where one exists. */
function Reference({ level, keyLabel }) {
  let aid = null;

  if (level.cipher === 'caesar') {
    const shift = parseInt(level.key, 10);
    aid = <LetterPairs to={ALPHABET.split('').map((letter) => shiftLetter(letter, shift))} />;
  } else if (level.cipher === 'monoalphabetic') {
    aid = <LetterPairs to={level.key.split('')} />;
  } else if (level.cipher === 'polybius') {
    aid = (
      <table className="polybius-square" aria-label="Polybius square">
        <thead>
          <tr>
            <th scope="col" aria-label="Row" />
            {[1, 2, 3, 4, 5].map((column) => (
              <th scope="col" key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {POLYBIUS_ROWS.map((row, index) => (
            <tr key={row}>
              <th scope="row">{index + 1}</th>
              {row.split('').map((letter) => (
                <td key={letter}>{letter === 'I' ? 'I/J' : letter}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <div className="key">
      <p className="key-line" data-testid="level-key">
        <span>{keyLabel}</span> <b>{getKeyDisplay(level.cipher, level.key)}</b>
      </p>
      {aid}
    </div>
  );
}

/** The solved text: pencil that turns violet, each letter keeps its final place. */
function SolvedText({ text }) {
  let count = 0;
  return (
    <>
      <p className="solved" aria-hidden="true">
        {text.split(' ').map((word, index) => (
          <span className="solved__word" key={index}>
            {word.split('').map((letter, position) => (
              <span key={position} data-letter={letter} style={{ '--n': count++ }}>{letter}</span>
            ))}
          </span>
        ))}
      </p>
      <p className="visually-hidden">{text}</p>
    </>
  );
}

function CipherGame({ onLeave, onOpenLab, active = true, initialLevel = 1 }) {
  const [currentLevel, setCurrentLevel] = useState(initialLevel);
  const [levelData, setLevelData] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentHintIndex, setCurrentHintIndex] = useState(0);
  const [gameProgress, setGameProgress] = useState(loadProgress());
  const [feedback, setFeedback] = useState(null);
  const [levelScore, setLevelScore] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const resultRef = useRef(null);
  const answerRef = useRef(null);
  const titleRef = useRef(null);

  // Identifies the latest level load so slower, stale responses are ignored.
  const loadRequestRef = useRef(0);

  /**
   * Builds a level and fixes its accepted answers before it is playable:
   * - encrypt levels: the API's ciphertext of the plaintext is the answer;
   * - decrypt levels: the API's ciphertext is the challenge, and the intended
   *   plaintext (plus the cipher's literal decryption, see game/answers.js)
   *   is the answer.
   */
  const loadLevel = useCallback(async (levelNumber) => {
    const requestId = ++loadRequestRef.current;
    const level = generateLevel(levelNumber);
    level.startTime = Date.now();

    setUserAnswer('');
    setFeedback(null);
    setCurrentHintIndex(0);
    setLevelScore(0);
    setElapsedTime(0);
    setError('');
    setIsLoading(true);

    try {
      const ciphertext = await callCipherApi('encrypt', level, level.plaintext);
      const rawDecryption = level.mode === 'decrypt'
        ? await callCipherApi('decrypt', level, ciphertext)
        : undefined;
      if (requestId !== loadRequestRef.current) return;

      level.challengeText = level.mode === 'encrypt' ? level.plaintext : ciphertext;
      level.answerText = level.mode === 'encrypt' ? ciphertext : level.plaintext;
      level.acceptedAnswers = buildAcceptedAnswers({
        cipher: level.cipher,
        mode: level.mode,
        plaintext: level.plaintext,
        ciphertext,
        rawDecryption
      });
      setLevelData(level);
    } catch (err) {
      if (requestId !== loadRequestRef.current) return;
      // Never leave a previous level's data playable under the new level number.
      setLevelData(null);
      setError(err.message);
    } finally {
      if (requestId === loadRequestRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLevel(currentLevel);
  }, [currentLevel, loadLevel]);

  useEffect(() => {
    if (!levelData || levelData.completed) return;
    const interval = setInterval(() => {
      if (levelData.startTime) {
        setElapsedTime(Math.floor((Date.now() - levelData.startTime) / 1000));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [levelData]);

  const handleCorrectAnswer = () => {
    const endTime = Date.now();
    const elapsedSeconds = levelData.startTime ? (endTime - levelData.startTime) / 1000 : 0;
    const score = computeScore({
      level: currentLevel,
      guessesLeft: levelData.guessesLeft,
      guessesAllowed: levelData.guessesAllowed,
      hintsUsed: levelData.hintsUsed,
      elapsedSeconds
    });

    setLevelScore(score);
    setFeedback({ type: 'success' });

    const newProgress = {
      ...gameProgress,
      highestLevel: Math.max(gameProgress.highestLevel, currentLevel + 1),
      scores: { ...gameProgress.scores, [currentLevel]: score },
      totalScore: (gameProgress.totalScore || 0) + score
    };
    setGameProgress(newProgress);
    saveProgress(newProgress);
    setLevelData({ ...levelData, completed: true, score, endTime });
  };

  const handleWrongAnswer = () => {
    const newGuessesLeft = levelData.guessesLeft - 1;
    if (newGuessesLeft <= 0) {
      setFeedback({ type: 'failed' });
      setLevelData({ ...levelData, guessesLeft: 0, completed: true });
    } else {
      setLevelData({ ...levelData, guessesLeft: newGuessesLeft });
      setFeedback({ type: 'wrong', text: `Not quite. ${attemptsText(newGuessesLeft, levelData.guessesAllowed)}.` });
    }
  };

  const validateAnswer = (event) => {
    if (event) event.preventDefault();
    if (!levelData || levelData.completed || isLoading || levelData.level !== currentLevel) return;
    if (!userAnswer.trim()) {
      setFeedback({ type: 'wrong', text: 'Type your answer first.' });
      return;
    }
    if (isCorrectAnswer(userAnswer, levelData)) {
      handleCorrectAnswer();
    } else {
      handleWrongAnswer();
    }
  };

  const showNextHint = useCallback(() => {
    if (!levelData || levelData.completed || currentHintIndex >= levelData.hints.length) return;
    setCurrentHintIndex(currentHintIndex + 1);
    setLevelData({ ...levelData, hintsUsed: levelData.hintsUsed + 1 });
  }, [levelData, currentHintIndex]);

  const goToLevel = (number) => {
    // Selecting the level already in play must not restart it: that would
    // silently restore attempts and wipe hint usage. Retry has its own button.
    if (number !== currentLevel) setCurrentLevel(number);
  };

  // The button just pressed goes away, so the new level's answer box (or its
  // name, on a touch screen) takes over the keyboard once it is ready.
  const moveFocus = useRef(false);

  const nextLevel = () => {
    moveFocus.current = true;
    if (currentLevel < TOTAL_LEVELS) setCurrentLevel(currentLevel + 1);
  };

  const retryLevel = () => {
    moveFocus.current = true;
    loadLevel(currentLevel);
  };

  const [resetting, setResetting] = useState(false);
  const closeReset = useCallback(() => setResetting(false), []);
  const resetProgress = () => {
    setResetting(false);
    localStorage.removeItem('cipherGameProgress');
    setGameProgress({ highestLevel: 1, scores: {}, totalScore: 0 });
    // Load level 1 explicitly; changing currentLevel alone does nothing when
    // the player is already on level 1.
    if (currentLevel === 1) {
      loadLevel(1);
    } else {
      setCurrentLevel(1);
    }
  };

  // Esc leaves (Enter submits the form). The handler is read through a ref so
  // a key press right after a render never reaches a stale closure.
  const leaveRef = useRef(onLeave);
  leaveRef.current = onLeave;

  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      // A dialog on top takes Escape for itself.
      if (event.key === 'Escape' && !document.querySelector('[role="dialog"]')) leaveRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  // The answer form goes away once a level is cleared, so move focus to the result.
  const isCleared = Boolean(levelData && levelData.completed && levelData.guessesLeft > 0);
  useEffect(() => {
    if (isCleared) resultRef.current?.focus();
  }, [isCleared]);

  const ready = levelData && levelData.level === currentLevel;
  const inPlay = Boolean(ready && !levelData.completed && !isLoading);
  useEffect(() => {
    if (!inPlay || !moveFocus.current) return;
    moveFocus.current = false;
    (usesKeyboard() ? answerRef : titleRef).current?.focus({ preventScroll: true });
  }, [inPlay, levelData]);
  const guide = ready ? guideFor(levelData.cipher) : null;
  const hintsLeft = ready ? levelData.hints.length - currentHintIndex : 0;

  let stage;
  if (ready) {
    const failed = levelData.completed && levelData.guessesLeft === 0;
    const formatNote = getAnswerFormatNote(levelData.cipher, levelData.mode);

    stage = (
      <>
        <div className="stage-top">
          <span>Level {currentLevel} of {TOTAL_LEVELS}</span>
          <span className="stage-time">{formatTime(elapsedTime)}</span>
        </div>
        <h1 ref={titleRef} tabIndex={-1}>{guide.name}</h1>
        <p className="stage-task">{getModeInstruction(levelData.mode)}</p>

        <strong className="message" data-testid="challenge-text">{levelData.challengeText}</strong>

        {isCleared ? (
          <div className="level-result" role="status" tabIndex={-1} ref={resultRef}>
            <SolvedText text={levelData.answerText} />
            <h2>Level {currentLevel} cleared</h2>
            <p>
              You scored {levelScore} points
              {levelData.guessesLeft === levelData.guessesAllowed && levelData.hintsUsed === 0
                ? ', with no wrong answers and no hints.'
                : '.'}
            </p>
            {currentLevel < TOTAL_LEVELS ? (
              <Button onClick={nextLevel}>Next level</Button>
            ) : (
              <p>You have finished every CipherQuest level.</p>
            )}
          </div>
        ) : (
          <>
            <Reference level={levelData} keyLabel={guide.keyLabel} />
            <form className="answer-form" onSubmit={validateAnswer}>
              <label htmlFor="answer">
                Your answer
                <span>{attemptsText(levelData.guessesLeft, levelData.guessesAllowed)}</span>
              </label>
              <div>
                <input
                  ref={answerRef}
                id="answer"
                  value={userAnswer}
                  onChange={(event) => setUserAnswer(event.target.value)}
                  autoComplete="off"
                  spellCheck="false"
                  aria-describedby={formatNote ? 'answer-format' : undefined}
                  disabled={levelData.completed}
                />
                <Button type="submit" disabled={levelData.completed}>
                  Check answer
                </Button>
              </div>
              {formatNote && <p className="format-note" id="answer-format">{formatNote}</p>}
              {feedback && feedback.type === 'wrong' && (
                <p className="answer-status" role="status">
                  {feedback.text}
                </p>
              )}
            </form>
          </>
        )}

        {failed && (
          <div className="level-result level-result--failed" role="status">
            <h2>Out of attempts</h2>
            <p>The message stays the same, so you can try again right away.</p>
            <Button onClick={retryLevel}>
              Try again
            </Button>
          </div>
        )}

        {!levelData.completed && (
          <div className="hint-row">
            <Button variant="secondary" onClick={showNextHint} disabled={hintsLeft === 0}>
              Use a hint{hintsLeft > 0 ? ` (${hintsLeft} left)` : ''}
            </Button>
            <p role="status">
              {currentHintIndex > 0 ? (
                <>
                  <strong>Hint {currentHintIndex}:</strong> {levelData.hints[currentHintIndex - 1]}
                </>
              ) : (
                'Hints cost a few points but never reveal the answer.'
              )}
            </p>
          </div>
        )}
      </>
    );
  } else if (error && !isLoading) {
    stage = (
      <div className="load-state" role="alert">
        <h2>Couldn’t load this level</h2>
        <p>{error}</p>
        <Button variant="secondary" onClick={retryLevel}>
          Try again
        </Button>
      </div>
    );
  } else {
    stage = (
      <div className="load-state" role="status">
        Loading level {currentLevel}…
      </div>
    );
  }

  return (
    <main className="page game-layout">
      <section className="game-stage">
        {stage}
      </section>

      <aside className="game-side">
        {guide && (
          <section className="field-notes">
            <h2>{guide.title}</h2>
            <p>{guide.body}</p>
            <Button variant="secondary" onClick={onOpenLab}>
              Try it in Cipher Lab
            </Button>
          </section>
        )}

        <section>
          <h2>Levels</h2>
          <div className="level-grid">
            {Array.from({ length: TOTAL_LEVELS }, (_, index) => {
              const number = index + 1;
              const unlocked = number <= gameProgress.highestLevel;
              const score = gameProgress.scores ? gameProgress.scores[number] : undefined;
              const state = score ? 'cleared' : unlocked ? 'open' : 'locked';
              return (
                <button
                  key={number}
                  className={`stop stop--${state} ${number === currentLevel ? 'is-next' : ''}`}
                  disabled={!unlocked || isLoading}
                  onClick={() => goToLevel(number)}
                  aria-label={`Level ${number}${score ? `, cleared, ${score} points` : ''}${unlocked ? '' : ', locked'}`}
                  aria-current={number === currentLevel ? 'step' : undefined}
                >
                  {number}
                </button>
              );
            })}
          </div>
          <div className="levels-footer">
            <span>
              Total score <strong>{gameProgress.totalScore || 0}</strong>
            </span>
            <Button variant="text" onClick={() => setResetting(true)}>
              Reset progress
            </Button>
          </div>
        </section>

        <section className="controls">
          <h2>Keyboard</h2>
          <p><kbd>Enter</kbd> Check answer</p>
          <p><kbd>Esc</kbd> Leave game</p>
        </section>
      </aside>
      <Dialog open={resetting} onClose={closeReset} title="Reset CipherQuest?">
        <p>This clears every level you’ve finished and your score. It can’t be undone. Your daily puzzles and streak stay.</p>
        <div className="dialog__choices">
          <Button variant="secondary" onClick={closeReset} data-first>Keep my progress</Button>
          <Button onClick={resetProgress}>Reset</Button>
        </div>
      </Dialog>
    </main>
  );
}

export default CipherGame;
