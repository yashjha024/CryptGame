import React, { useEffect, useRef, useState } from 'react';
import { Button, Link } from './Shell';
import { currentStreak, formatTime, hintsText, longDate, resultText, splitId } from '../game/daily';
import { DAILY_GAMES, morePath } from '../game/dailyGames';

function ShareButton({ text }) {
  const [message, setMessage] = useState('');
  const share = async () => {
    // Phones have a share sheet people know; elsewhere copying is quicker.
    if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copied. Paste it anywhere.');
    } catch (e) {
      setMessage('Your browser blocked copying. Select the text below instead.');
    }
  };
  return (
    <>
      <Button variant="secondary" onClick={share}>Share result</Button>
      <p className="share-note" role="status">{message}</p>
      {message.startsWith('Your browser') && <p className="share-text">{text}</p>}
    </>
  );
}

function Result({ info, date, isToday, daily, onNavigate, onAnother }) {
  const { seconds, hints } = daily;
  const { day, extra } = splitId(date);
  const { days } = extra ? { days: 0 } : currentStreak(day);
  const next = isToday && DAILY_GAMES.find((game) => game.id !== info.id && !game.load(day).solved);
  const name = extra ? `${info.name} extra ${extra}` : info.name;
  return (
    <>
      <h2>Solved in {formatTime(seconds)}</h2>
      <p>
        {hints === 0 ? 'You didn’t use any hints.' : `You used ${hintsText(hints)}.`}
        {days === 1 && ' That starts a new streak: come back tomorrow to make it 2 days.'}
        {days > 1 && ` That’s ${days} days in a row.`}
      </p>
      {isToday &&
        (extra ? (
          <Button onClick={onAnother}>Play another {info.name}</Button>
        ) : (
          <Link to={morePath(info)} onNavigate={onNavigate} className="button button--primary">
            Play another {info.name}
          </Link>
        ))}
      <ShareButton
        text={resultText({ name, date: day, seconds, hints, url: `${window.location.origin}${info.path}` })}
      />
      {isToday && (
        <p className="puzzle__next">
          {next ? (
            <>
              Or try something else: <Link to={next.path} onNavigate={onNavigate}>today’s {next.name}</Link>.
            </>
          ) : (
            'You’ve finished all of today’s puzzles. New daily ones arrive at midnight.'
          )}
        </p>
      )}
    </>
  );
}

/** Undo, Start again and Hint, for the puzzles without their own set of tools. */
export function Tools({ daily, onHint, onRestart, canRestart }) {
  return (
    <div className="tools tools--three">
      <Button variant="secondary" onClick={daily.undo} disabled={!daily.canUndo}>Undo</Button>
      <Button variant="secondary" onClick={onRestart} disabled={!canRestart}>Start again</Button>
      <Button variant="secondary" onClick={onHint}>Hint</Button>
    </div>
  );
}

/** Page around a daily puzzle: title and clock, the board, then controls or the result. */
export function PuzzlePage({ info, date, isToday, daily, rule, board, children, onNavigate, onPlayToday, onAnother, onKeyDown }) {
  const { solved, seconds } = daily;
  const { day, extra } = splitId(date);
  const resultRef = useRef(null);
  const wasSolved = useRef(solved);

  useEffect(() => {
    if (solved && !wasSolved.current) resultRef.current?.focus({ preventScroll: true });
    wasSolved.current = solved;
  }, [solved]);

  return (
    <main className={`page puzzle puzzle--${info.id}`} onKeyDown={onKeyDown}>
      <div className="puzzle__head">
        <h1>{info.name}</h1>
        <p className="puzzle__meta">
          <span>{longDate(day)}{extra > 0 && `, extra ${extra}`}</span>
          {!solved && (
            <span className="puzzle__time" role="timer" aria-label={`Time ${formatTime(seconds)}`}>
              {formatTime(seconds)}
            </span>
          )}
        </p>
        {!solved && <p className="puzzle__rule">{rule}</p>}
      </div>

      <div className="puzzle__board">{board}</div>

      <div className="puzzle__side">
        {!isToday && (
          <div className="puzzle__new-day">
            <p>A new day’s puzzle is ready.</p>
            <Button variant="secondary" onClick={onPlayToday}>Play today’s</Button>
          </div>
        )}
        {solved ? (
          <div className="puzzle__result" ref={resultRef} tabIndex={-1}>
            <Result info={info} date={date} isToday={isToday} daily={daily} onNavigate={onNavigate} onAnother={onAnother} />
          </div>
        ) : (
          <>
            {children}
            {extra > 0 && isToday && (
              <Button variant="text" onClick={onAnother}>Skip to a different one</Button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
