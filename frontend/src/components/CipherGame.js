import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { generateLevel, getCipherDisplayName } from '../game/levels';
import Footer from './Footer';
import { Button } from './ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { Input } from './ui/Input';
import { LoadingSpinner } from './ui/Loading';
import { ProgressMap } from './ui/ProgressMap';
import { Modal } from './ui/Modal';

const API_BASE = process.env.REACT_APP_API_URL || '';

function computeScore({ level, guessesLeft, guessesAllowed, hintsUsed, elapsedSeconds }) {
  const base = 100 * level;
  const guessFactor = guessesLeft / guessesAllowed;
  const hintPenalty = Math.max(0.5, 1 - 0.2 * hintsUsed);
  const timeFactor = elapsedSeconds ? Math.max(0.5, 1.5 - elapsedSeconds / 60) : 1;
  return Math.round(base * guessFactor * hintPenalty * timeFactor);
}

function loadProgress() {
  try {
    const saved = localStorage.getItem('cipherGameProgress');
    if (saved) return JSON.parse(saved);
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

function CipherGame({ onBackToUtility }) {
  const [currentLevel, setCurrentLevel] = useState(1);
  const [levelData, setLevelData] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [currentHintIndex, setCurrentHintIndex] = useState(0);
  const [gameProgress, setGameProgress] = useState(loadProgress());
  const [showSuccess, setShowSuccess] = useState(false);
  const [showFailure, setShowFailure] = useState(false);
  const [levelScore, setLevelScore] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);

  useEffect(() => {
    const level = generateLevel(currentLevel);
    level.startTime = Date.now();
    if (level.mode === 'decrypt') {
      initializeDecryptLevel(level);
    } else {
      level.challengeText = level.plaintext;
      level.answerText = '';
      setLevelData(level);
    }
  }, [currentLevel]);

  useEffect(() => {
    if (!levelData || levelData.completed) return;
    const interval = setInterval(() => {
      if (levelData.startTime) {
        setElapsedTime(Math.floor((Date.now() - levelData.startTime) / 1000));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [levelData]);

  const initializeDecryptLevel = async (level) => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE}/encrypt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: level.plaintext,
          cipher_type: level.cipher,
          key: level.key
        })
      });
      if (!response.ok) throw new Error('Failed to initialize level');
      const data = await response.json();
      level.challengeText = data.result;
      level.answerText = level.plaintext;
      setLevelData(level);
    } catch (err) {
      setError(`INIT_FAILED: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const validateAnswer = async () => {
    if (!userAnswer.trim()) {
      setError('INPUT_REQUIRED');
      return;
    }
    setIsLoading(true);
    setError('');

    try {
      const endpoint = levelData.mode === 'encrypt' ? '/encrypt' : '/decrypt';
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: levelData.mode === 'encrypt' ? levelData.plaintext : levelData.challengeText,
          cipher_type: levelData.cipher,
          key: levelData.key
        })
      });

      if (!response.ok) throw new Error('Validation failed');
      const data = await response.json();
      const correctAnswer = data.result.trim().toUpperCase();
      const userAnswerUpper = userAnswer.trim().toUpperCase();

      if (correctAnswer === userAnswerUpper) {
        handleCorrectAnswer();
      } else {
        handleWrongAnswer();
      }
    } catch (err) {
      setError(`VALIDATION_ERR: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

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
    setShowSuccess(true);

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
      setShowFailure(true);
      setLevelData({ ...levelData, guessesLeft: 0, completed: true });
    } else {
      setLevelData({ ...levelData, guessesLeft: newGuessesLeft });
      setShowFailure(true);
      setTimeout(() => setShowFailure(false), 2000);
    }
  };

  const showNextHint = () => {
    if (currentHintIndex < levelData.hints.length) {
      setShowHint(true);
      setCurrentHintIndex(currentHintIndex + 1);
      setLevelData({ ...levelData, hintsUsed: levelData.hintsUsed + 1 });
    }
  };

  const nextLevel = () => {
    if (currentLevel < 15) {
      setCurrentLevel(currentLevel + 1);
      setUserAnswer('');
      setShowSuccess(false);
      setShowFailure(false);
      setShowHint(false);
      setCurrentHintIndex(0);
      setLevelScore(0);
      setElapsedTime(0);
      setError('');
    }
  };

  const retryLevel = () => {
    const level = generateLevel(currentLevel);
    level.startTime = Date.now();
    if (level.mode === 'decrypt') {
      initializeDecryptLevel(level);
    } else {
      setLevelData(level);
    }
    setUserAnswer('');
    setShowSuccess(false);
    setShowFailure(false);
    setShowHint(false);
    setCurrentHintIndex(0);
    setLevelScore(0);
    setElapsedTime(0);
    setError('');
  };

  const resetProgress = () => {
    if (window.confirm('SYS_PROMPT: RESET_ALL_PROGRESS?')) {
      localStorage.removeItem('cipherGameProgress');
      setGameProgress({ highestLevel: 1, scores: {}, totalScore: 0 });
      setCurrentLevel(1);
      retryLevel();
    }
  };

  if (!levelData) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-cryptic-dark">
        <LoadingSpinner message="LOADING_LEVEL_DATA" />
      </div>
    );
  }

  const cipherName = getCipherDisplayName(levelData.cipher);

  return (
    <div className="min-h-screen bg-cryptic-dark text-cryptic-text flex flex-col font-sans selection:bg-cryptic-accent selection:text-cryptic-dark">
      <div className="container mx-auto px-6 py-8 pb-20 relative z-10 max-w-5xl">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 pb-6 border-b border-cryptic-border">
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-tight">Campaign_Mode</h1>
            <p className="text-cryptic-muted font-mono text-sm mt-1">> TOTAL_SCORE: <span className="text-cryptic-accent">{gameProgress.totalScore || 0}</span></p>
          </div>
          <div className="flex gap-3 mt-4 md:mt-0">
            <Button onClick={onBackToUtility} variant="outline" size="sm" className="font-mono uppercase text-xs">
              [ SANDBOX ]
            </Button>
            <Button onClick={resetProgress} variant="danger" size="sm" className="font-mono uppercase text-xs">
              [ RESET ]
            </Button>
          </div>
        </header>

        {/* Level Status */}
        <div className="mb-6 flex justify-between items-end font-mono">
          <div>
            <h2 className="text-3xl font-bold text-cryptic-accent uppercase tracking-wider mb-1">
              LEVEL {currentLevel}
            </h2>
            <p className="text-cryptic-muted text-sm uppercase tracking-widest">
              ALG: {cipherName} | KEY: HIDDEN
            </p>
          </div>
          <div className="text-right">
            <div className="text-cryptic-muted text-xs uppercase mb-1">
              GUESSES: <span className="text-cryptic-text">{levelData.guessesLeft} / {levelData.guessesAllowed}</span>
            </div>
            {elapsedTime > 0 && (
              <div className="text-cryptic-muted text-xs uppercase">
                T: <span className="text-cryptic-text">{Math.floor(elapsedTime / 60)}:{(elapsedTime % 60).toString().padStart(2, '0')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Main Game Area */}
        <Card className="mb-8 border-cryptic-border shadow-none">
          <CardHeader className="bg-cryptic-surface flex flex-row items-center justify-between">
            <CardTitle className="font-mono text-sm tracking-widest text-cryptic-muted uppercase">
              {levelData.mode === 'encrypt' ? '> TASK: ENCRYPT_SEQUENCE' : '> TASK: DECRYPT_SEQUENCE'}
            </CardTitle>
            {showFailure && (
              <span className="text-cryptic-error font-mono text-xs uppercase animate-pulse">ACCESS_DENIED</span>
            )}
          </CardHeader>
          <CardContent className="p-8">
            <div className="bg-cryptic-dark border border-cryptic-border rounded-sm p-6 mb-8 text-center min-h-[120px] flex items-center justify-center">
              <p className="text-2xl md:text-3xl font-mono text-cryptic-text break-words uppercase tracking-widest leading-relaxed">
                {levelData.mode === 'encrypt' ? levelData.plaintext : levelData.challengeText}
              </p>
            </div>

            {error && (
              <div className="mb-4 text-cryptic-error font-mono text-xs uppercase bg-cryptic-error/10 p-2 border border-cryptic-error/30">
                ERR: {error}
              </div>
            )}

            <div className="mb-8">
              <label className="block text-cryptic-muted font-mono text-xs mb-3 uppercase tracking-widest">> INPUT_ANSWER</label>
              <Input
                type="text"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && !isLoading && validateAnswer()}
                disabled={levelData.completed || isLoading}
                placeholder="TYPE_HERE..."
                className="w-full text-lg h-14 uppercase"
              />
            </div>

            <div className="flex gap-4 flex-wrap">
              <Button
                onClick={validateAnswer}
                disabled={levelData.completed || isLoading}
                variant="primary"
                className="font-mono uppercase tracking-widest"
              >
                {isLoading ? 'PROCESSING...' : '[ SUBMIT ]'}
              </Button>

              {!levelData.completed && currentHintIndex < levelData.hints.length && (
                <Button
                  onClick={showNextHint}
                  variant="outline"
                  className="font-mono uppercase tracking-widest text-cryptic-muted hover:text-white"
                >
                  [ HINT: {levelData.hints.length - currentHintIndex} ]
                </Button>
              )}

              {levelData.completed && levelData.guessesLeft > 0 && (
                <Button
                  onClick={currentLevel < 15 ? nextLevel : () => {}}
                  variant="primary"
                  className="font-mono uppercase tracking-widest"
                >
                  {currentLevel < 15 ? '[ NEXT_LEVEL ]' : '[ CAMPAIGN_COMPLETE ]'}
                </Button>
              )}

              {levelData.completed && levelData.guessesLeft === 0 && (
                <Button
                  onClick={retryLevel}
                  variant="outline"
                  className="font-mono uppercase tracking-widest"
                >
                  [ RETRY_LEVEL ]
                </Button>
              )}
            </div>

            {showHint && currentHintIndex > 0 && (
              <div className="mt-6 border-l-2 border-cryptic-muted pl-4 py-2 font-mono text-sm text-cryptic-muted uppercase">
                <span className="text-cryptic-text font-bold">> HINT_LOG_{currentHintIndex}: </span>
                {levelData.hints[currentHintIndex - 1]}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Modal for Success State */}
        <Modal 
          isOpen={showSuccess} 
          onClose={() => {
            setShowSuccess(false);
            if (currentLevel < 15) nextLevel();
          }}
          title="[ SEQUENCE_ACCEPTED ]"
        >
          <div className="font-mono flex flex-col items-center justify-center p-4">
            <p className="text-cryptic-text mb-4 uppercase text-sm tracking-wider">LEVEL {currentLevel} CLEARED</p>
            <p className="text-cryptic-accent font-bold mb-4 uppercase tracking-widest text-lg">
              SCORE_GRANTED: {levelScore}
            </p>
            {levelData.guessesLeft === levelData.guessesAllowed && levelData.hintsUsed === 0 && (
              <p className="text-cryptic-text text-xs uppercase tracking-widest mb-6">NOTE: FLAWLESS_EXECUTION</p>
            )}
            {currentLevel < 15 && (
              <Button
                onClick={() => {
                  setShowSuccess(false);
                  nextLevel();
                }}
                variant="primary"
                className="uppercase tracking-widest w-full"
              >
                [ PROCEED_TO_NEXT ]
              </Button>
            )}
          </div>
        </Modal>

        {/* Level Progress Map Primitive */}
        <ProgressMap 
          levelsCount={15}
          currentLevel={currentLevel}
          highestLevel={gameProgress.highestLevel}
          scores={gameProgress.scores}
          onSelectLevel={(levelNum) => {
            if (!levelData.completed) setCurrentLevel(levelNum);
          }}
        />
        
        <Footer />
      </div>
    </div>
  );
}

export default CipherGame;

