import React, { useCallback, useEffect, useRef, useState } from 'react';
import Home from './components/Home';
import CipherGame from './components/CipherGame';
import CipherLab from './components/CipherLab';
import Daily from './components/Daily';
import { AboutDialog, SiteHeader } from './components/Shell';
import { readProgress } from './game/progress';
import useRoute from './hooks/useRoute';

const THEME_KEY = 'cryptic-theme';

function initialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch (e) {
    // Storage unavailable (private mode); follow the device instead.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light';
}

function firstLevelToPlay() {
  const progress = readProgress();
  return progress.finished ? 1 : progress.unlocked;
}

function App() {
  const { path, route, navigate } = useRoute();
  const { screen } = route;
  // The CipherQuest game that is open, or null. It stays mounted on other
  // screens, so going back to it never loses a half-typed answer.
  const [game, setGame] = useState(() => (screen === 'game' ? { id: 0, level: firstLevelToPlay() } : null));
  const [theme, setTheme] = useState(initialTheme);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // The browser's own bar matches the page.
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = theme === 'dark' ? '#18233f' : '#e6ecef';
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
      // Ignore: the theme still applies for this visit.
    }
  }, [theme]);

  const closeAbout = useCallback(() => setAboutOpen(false), []);

  // Reached by link, Back or Forward with no game open yet.
  useEffect(() => {
    if (screen === 'game') setGame((open) => open || { id: 0, level: firstLevelToPlay() });
  }, [screen]);

  // Keyboard and screen reader users continue from the new screen, not the top bar.
  const lastPath = useRef(path);
  useEffect(() => {
    if (lastPath.current === path) return;
    lastPath.current = path;
    const main = [...document.querySelectorAll('main')].find((element) => !element.closest('[hidden]'));
    if (!main || main.contains(document.activeElement)) return;
    main.tabIndex = -1;
    main.focus({ preventScroll: true });
  }, [path]);

  const goHome = useCallback(() => navigate('/'), [navigate]);
  const openLab = () => navigate('/lab');

  const playGame = (level) => {
    setGame((open) => ({ id: open ? open.id + 1 : 0, level }));
    navigate('/cipherquest');
  };

  return (
    <div className="app-shell" data-theme={theme} data-game={route.game}>
      <SiteHeader
        screen={screen}
        theme={theme}
        onToggleTheme={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
        onNavigate={navigate}
        onAbout={() => setAboutOpen(true)}
      />

      {screen === 'home' && <Home onPlay={playGame} onNavigate={navigate} />}

      {screen === 'daily' && <Daily key={path} gameId={route.game} more={route.more} onNavigate={navigate} />}

      {game && (
        <div hidden={screen !== 'game'}>
          <CipherGame
            key={game.id}
            active={screen === 'game'}
            initialLevel={game.level}
            onLeave={goHome}
            onOpenLab={openLab}
          />
        </div>
      )}

      {screen === 'lab' && (
        <CipherLab
          onBack={game ? () => navigate('/cipherquest') : goHome}
          backLabel={game ? 'Back to CipherQuest' : 'Back to home'}
        />
      )}

      <AboutDialog open={aboutOpen} onClose={closeAbout} />
    </div>
  );
}

export default App;
