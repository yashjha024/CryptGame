import React, { forwardRef, useEffect, useRef } from 'react';
import Icon from './Icon';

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

/** Top bar on every screen. In CipherQuest it offers the way out instead of About. */
export function SiteHeader({ screen, theme, onToggleTheme, onHome, onOpenLab, onAbout }) {
  const inGame = screen === 'game';
  return (
    <header className={`site-header ${inGame ? 'site-header--game' : ''}`}>
      <button type="button" className="wordmark" onClick={onHome} aria-label="Cryptic home">
        Cryptic
      </button>
      <nav aria-label="Main">
        <button
          type="button"
          className="site-header__lab"
          onClick={onOpenLab}
          aria-current={screen === 'lab' ? 'page' : undefined}
        >
          Cipher Lab
        </button>
        {!inGame && (
          <button type="button" onClick={onAbout}>
            About
          </button>
        )}
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        {inGame && (
          <Button variant="secondary" onClick={onHome}>
            Leave game
          </Button>
        )}
      </nav>
    </header>
  );
}

export function AboutDialog({ open, onClose }) {
  const closeRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    // Remember what opened the dialog so focus can return there on close.
    const opener = document.activeElement;
    closeRef.current?.focus();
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
    const focusable = [...dialogRef.current.querySelectorAll('a[href], button:not([disabled])')];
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
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={trapFocus}
      >
        <h2 id="about-title">About Cryptic</h2>
        <p>Cryptic is a home for original browser games about codes and patterns.</p>
        <p>CipherQuest and Cipher Lab are ready to use. More games are being made.</p>
        <p>
          Made by{' '}
          <a href="https://www.linkedin.com/in/yashjha024/" target="_blank" rel="noopener noreferrer">
            Yash Jha
          </a>
          .
        </p>
        <Button variant="secondary" onClick={onClose} ref={closeRef}>
          Close
        </Button>
      </div>
    </div>
  );
}
