import React, { useCallback, useEffect, useState } from 'react';
import Home from './components/Home';
import CipherGame from './components/CipherGame';
import CipherLab from './components/CipherLab';
import { AboutDialog, SiteHeader } from './components/Shell';

const THEME_KEY = 'cryptic-theme';

function initialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (e) {
    // Storage unavailable (private mode); fall back to the design default.
  }
  return 'light';
}

function App() {
  // screen: 'home' | 'game' | 'lab'
  const [screen, setScreen] = useState('home');
  // Level CipherQuest was opened at; null when closed. It stays mounted while
  // Cipher Lab is open from inside the game, so no progress in a level is lost.
  const [gameLevel, setGameLevel] = useState(null);
  const [theme, setTheme] = useState(initialTheme);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      // Ignore: the theme still applies for this visit.
    }
  }, [theme]);

  const closeAbout = useCallback(() => setAboutOpen(false), []);

  const show = useCallback((next) => {
    setScreen(next);
    window.scrollTo(0, 0);
  }, []);

  const goHome = useCallback(() => {
    setGameLevel(null);
    show('home');
  }, [show]);

  const playGame = (level) => {
    setGameLevel(level);
    show('game');
  };

  const gameOpen = gameLevel !== null;

  return (
    <div className="app-shell" data-theme={theme}>
      <SiteHeader
        screen={screen}
        theme={theme}
        onToggleTheme={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
        onHome={goHome}
        onOpenLab={() => show('lab')}
        onAbout={() => setAboutOpen(true)}
      />

      {screen === 'home' && <Home onPlay={playGame} onOpenLab={() => show('lab')} />}

      {gameOpen && (
        <div hidden={screen !== 'game'}>
          <CipherGame
            active={screen === 'game'}
            initialLevel={gameLevel}
            onLeave={goHome}
            onOpenLab={() => show('lab')}
          />
        </div>
      )}

      {screen === 'lab' && (
        <CipherLab
          onBack={gameOpen ? () => show('game') : goHome}
          backLabel={gameOpen ? 'Back to CipherQuest' : 'Back to home'}
        />
      )}

      <AboutDialog open={aboutOpen} onClose={closeAbout} />
    </div>
  );
}

export default App;
