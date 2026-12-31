import React, { forwardRef, useEffect, useId, useRef } from 'react';
import Icon from './Icon';
import { setMotion, useMotion } from '../hooks/motion';

export const Button = forwardRef(function Button(
  { children, variant = 'primary', onClick, type = 'button', disabled = false, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`button button--${variant}`}
      onClick={onClick}
      disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  );
});

/** A real link (so it can open in a new tab) that switches screen without a reload. */
export function Link({ to, onNavigate, children, ...rest }) {
  const onClick = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(to);
  };
  return (
    <a href={to} onClick={onClick} {...rest}>
      {children}
    </a>
  );
}

const NAV_LINKS = [
  { to: '/', name: 'Puzzles', screen: 'daily' },
  { to: '/cipherquest', name: 'CipherQuest', screen: 'game' },
  { to: '/lab', name: 'Cipher Lab', screen: 'lab' }
];

export function ThemeToggle({ theme, onToggle }) {
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
    >
      <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
    </button>
  );
}

/** A letter C, and the same C turned seven places, like a cipher disk. */
function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 64 64" aria-hidden="true">
      <path fill="currentColor" d="M58.84 49.43A32 32 0 1 1 58.84 14.57L49.61 20.56A21 21 0 1 0 49.61 43.44Z" />
      <path className="logo-mark__turned" d="M40.02 17.58A16.5 16.5 0 1 1 20.76 19.92L27.57 27.24A6.5 6.5 0 1 0 35.16 26.32Z" />
    </svg>
  );
}

/** Top bar on every screen. In CipherQuest it offers the way out instead of About. */
export function SiteHeader({ screen, theme, onToggleTheme, onNavigate, onAbout }) {
  const inGame = screen === 'game';
  return (
    <header className={`site-header ${inGame ? 'site-header--game' : ''}`}>
      <Link to="/" onNavigate={onNavigate} className="wordmark" aria-label="Cryptic home">
        <LogoMark />
        Cryptic
      </Link>
      <nav aria-label="Main">
        {NAV_LINKS.map(({ to, name, screen: target }) => (
          <Link
            key={to}
            to={to}
            onNavigate={onNavigate}
            className="site-header__link"
            aria-current={screen === target ? 'page' : undefined}
          >
            {name}
          </Link>
        ))}
        {!inGame && (
          <button type="button" onClick={onAbout}>
            About
          </button>
        )}
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        {inGame && (
          <Button variant="secondary" onClick={() => onNavigate('/')}>
            Leave game
          </Button>
        )}
      </nav>
    </header>
  );
}

/** A dialog that keeps the keyboard inside and hands it back on close. Focus starts on `[data-first]`. */
export function Dialog({ open, onClose, title, className = '', children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    // Remember what opened the dialog so focus can return there on close.
    const opener = document.activeElement;
    dialogRef.current?.querySelector('[data-first]')?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
    };
  }, [open, onClose]);

  // Keep Tab / Shift+Tab inside the modal (it is aria-modal).
  const trapFocus = (event) => {
    if (event.key !== 'Tab' || !dialogRef.current) return;
    const focusable = [...dialogRef.current.querySelectorAll('a[href], input, button:not([disabled])')];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!open) return null;

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className={`dialog ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={trapFocus}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function AboutDialog({ open, onClose }) {
  const motion = useMotion();
  return (
    <Dialog open={open} onClose={onClose} title="About Cryptic">
      <p>Cryptic is a home for free puzzle games you play in your browser, with new puzzles every day.</p>
      <p>Your games and your streak are saved in this browser only. More daily puzzles are planned.</p>
      <p>
        Made by{' '}
        <a href="https://www.linkedin.com/in/yashjha024/" target="_blank" rel="noopener noreferrer">
          Yash Jha
        </a>
        .
      </p>
      <p>
        Animations are {motion === 'on' ? 'on' : 'off'}.{' '}
        <button type="button" className="button button--text" onClick={() => setMotion(motion !== 'on')}>
          Turn animations {motion === 'on' ? 'off' : 'on'}
        </button>
      </p>
      <Button variant="secondary" onClick={onClose} data-first>
        Close
      </Button>
    </Dialog>
  );
}
