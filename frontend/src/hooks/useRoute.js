import { useCallback, useEffect, useState } from 'react';

/** Every screen's address and browser-tab title. Hosting must serve index.html for these. */
export const ROUTES = {
  '/': { screen: 'home', title: 'Cryptic: a new puzzle every day' },
  '/sudoku': { screen: 'sudoku', size: 'classic', title: 'Sudoku | Cryptic' },
  '/sudoku/mini': { screen: 'sudoku', size: 'mini', title: 'Sudoku Mini | Cryptic' },
  '/cipherquest': { screen: 'game', title: 'CipherQuest | Cryptic' },
  '/lab': { screen: 'lab', title: 'Cipher Lab | Cryptic' }
};

function currentPath() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return ROUTES[path] ? path : '/';
}

export default function useRoute() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const onPop = () => setPath(currentPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = ROUTES[path].title;
  }, [path]);

  const navigate = useCallback((next) => {
    if (next !== window.location.pathname) window.history.pushState(null, '', next);
    setPath(next);
    window.scrollTo(0, 0);
  }, []);

  return { path, route: ROUTES[path], navigate };
}
