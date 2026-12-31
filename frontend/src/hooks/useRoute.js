import { useCallback, useEffect, useState } from 'react';

/** Every screen's address and browser-tab title. Hosting must serve index.html for these. */
export const ROUTES = {
  '/': { screen: 'home', title: 'Cryptic: a new puzzle every day' },
  '/sudoku': { screen: 'daily', game: 'classic', title: 'Sudoku | Cryptic' },
  '/sudoku/mini': { screen: 'daily', game: 'mini', title: 'Sudoku Mini | Cryptic' },
  '/trail': { screen: 'daily', game: 'trail', title: 'Trail | Cryptic' },
  '/quilt': { screen: 'daily', game: 'quilt', title: 'Quilt | Cryptic' },
  '/double-up': { screen: 'daily', game: 'double-up', title: 'Double Up | Cryptic' },
  '/chai-sort': { screen: 'daily', game: 'chai-sort', title: 'Chai Sort | Cryptic' },
  '/split-the-bill': { screen: 'daily', game: 'split-the-bill', title: 'Split the Bill | Cryptic' },
  '/cables': { screen: 'daily', game: 'cables', title: 'Cables | Cryptic' },
  '/cipherquest': { screen: 'game', game: 'cipherquest', title: 'CipherQuest | Cryptic' },
  '/lab': { screen: 'lab', game: 'lab', title: 'Cipher Lab | Cryptic' }
};

// Extra puzzles, such as /trail/more.
Object.entries(ROUTES).forEach(([path, route]) => {
  if (route.screen === 'daily') ROUTES[`${path}/more`] = { ...route, more: true, title: route.title.replace(' |', ' extras |') };
});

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

  const navigate = useCallback((next, { replace = false } = {}) => {
    if (replace) window.history.replaceState(null, '', next);
    else if (next !== window.location.pathname) window.history.pushState(null, '', next);
    setPath(next);
    window.scrollTo(0, 0);
  }, []);

  return { path, route: ROUTES[path], navigate };
}
