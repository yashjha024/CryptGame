import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';

const motionOf = () => document.documentElement.dataset.motion;

/** Loads the app fresh on a device that does or doesn't ask for less motion. */
function openOn({ still, saved }) {
  localStorage.clear();
  if (saved) localStorage.setItem('cryptic-motion', saved);
  window.history.replaceState(null, '', '/trail');
  window.scrollTo = jest.fn();
  window.matchMedia = (query) => ({ matches: still && query.includes('reduced-motion') });
  let App;
  jest.isolateModules(() => {
    jest.doMock('react', () => React);
    App = require('../../App').default;
  });
  return render(<App />);
}

afterEach(() => { delete window.matchMedia; });

test('a device that asks for less motion gets none, with one button to turn it on for good', () => {
  openOn({ still: true });
  expect(motionOf()).toBe('off');
  fireEvent.click(screen.getByRole('button', { name: 'Turn on animations' }));
  expect(motionOf()).toBe('on');
  expect(localStorage.getItem('cryptic-motion')).toBe('on');
  expect(screen.queryByRole('button', { name: 'Turn on animations' })).not.toBeInTheDocument();
});

test('other devices animate without being asked, and About can switch it off', () => {
  openOn({ still: false });
  expect(motionOf()).toBe('on');
  expect(screen.queryByRole('button', { name: 'Turn on animations' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'About' }));
  fireEvent.click(screen.getByRole('button', { name: 'Turn animations off' }));
  expect(motionOf()).toBe('off');
});

test('a saved choice wins over the device', () => {
  openOn({ still: true, saved: 'on' });
  expect(motionOf()).toBe('on');
});
