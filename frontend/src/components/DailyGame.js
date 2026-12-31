import React, { useCallback, useEffect, useRef, useState } from 'react';
import Certificate from './Certificate';
import Emblem from './Emblems';
import Lesson from './Lesson';
import { Button, Link } from './Shell';
import { currentStreak, formatTime, hintsText, longDate, splitId } from '../game/daily';
import { DAILY_GAMES, glance, morePath, stateOf } from '../game/dailyGames';
import { isNewTo, markLearned } from '../game/learned';
import { setMotion, useMotion, usesKeyboard } from '../hooks/motion';

/** Today's games, to see what's left and jump to another. */
function TodaysGames({ info, day, onNavigate }) {
  // The game just finished may not be saved yet, but is solved.
  const states = DAILY_GAMES.map((game) => (game.id === info.id ? 'solved' : stateOf(glance(game, day))));
  const solved = states.filter((state) => state === 'solved').length;
  return (
    <nav className="todays" aria-label="Today’s puzzles">
      <p>{solved === states.length ? `All ${solved} solved today. New ones at midnight.` : `${solved} of ${states.length} solved today`}</p>
      <ul>
        {DAILY_GAMES.map((game, i) => (
          <li key={game.id}>
            <Link
              to={game.path}
              onNavigate={onNavigate}
              aria-label={`${game.name}, ${states[i]}`}
              aria-current={game.id === info.id ? 'true' : undefined}
              title={game.name}
            >
              <Emblem game={game.id} solved={states[i] === 'solved'} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Result({ info, date, isToday, daily, onNavigate, onAnother }) {
  const { seconds, hints } = daily;
  const { day, extra } = splitId(date);
  const { days } = extra ? { days: 0 } : currentStreak(day);
  const [sharing, setSharing] = useState(false);
  const closeShare = useCallback(() => setSharing(false), []);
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
      <Button variant="secondary" onClick={() => setSharing(true)}>Share result</Button>
      <Certificate open={sharing} onClose={closeShare} info={info} date={date} seconds={seconds} hints={hints} />
      {isToday && <TodaysGames info={info} day={day} onNavigate={onNavigate} />}
    </>
  );
}

/** Gives a hint, then counts down to the next. It keeps its place for the keyboard while it waits. */
export function HintButton({ daily, onHint }) {
  const { hintWait, say } = daily;
  return (
    <button
      type="button"
      className={`button button--secondary ${hintWait ? 'is-waiting' : ''}`}
      aria-disabled={hintWait > 0}
      onClick={() => (hintWait ? say('Try a move while the next hint gets ready.') : onHint())}
    >
      {hintWait ? `Hint in ${hintWait}` : 'Hint'}
    </button>
  );
}

/** Undo, Start again and Hint, for the puzzles without their own set of tools. */
export function Tools({ daily, onHint, onRestart, canRestart }) {
  return (
    <div className="tools tools--three">
      <Button variant="secondary" onClick={daily.undo} disabled={!daily.canUndo}>Undo</Button>
      <Button variant="secondary" onClick={onRestart} disabled={!canRestart}>Start again</Button>
      <HintButton daily={daily} onHint={onHint} />
    </div>
  );
}

/** Page around a daily puzzle: title and clock, the board, then controls or the result. */
export function PuzzlePage({ info, date, isToday, daily, rule, board, children, onNavigate, onPlayToday, onAnother, onKeyDown }) {
  const { solved, seconds } = daily;
  const { day, extra } = splitId(date);
  const motion = useMotion();
  const [lesson, setLesson] = useState(() => !solved && isNewTo(info));
  const resultRef = useRef(null);
  const wasSolved = useRef(solved);

  useEffect(() => {
    if (solved && !wasSolved.current) resultRef.current?.focus({ preventScroll: true });
    wasSolved.current = solved;
  }, [solved]);

  const { paused } = daily;
  useEffect(() => {
    paused.current = lesson;
  }, [paused, lesson]);

  const closeLesson = useCallback(() => {
    markLearned(info);
    setLesson(false);
    if (usesKeyboard()) setTimeout(() => document.querySelector('.puzzle__board [tabindex="0"]')?.focus({ preventScroll: true }), 0);
  }, [info]);

  return (
    <>
      <main className={`page puzzle puzzle--${info.id}`} onKeyDown={onKeyDown}>
        <div className="puzzle__head">
          <h1>{info.name}</h1>
          <p className="puzzle__meta">
            <span>{longDate(day)}{extra > 0 && `, extra ${extra}`}</span>
            {!solved && <span className="puzzle__progress">{info.progress({ ...daily.loaded, state: daily.state })}</span>}
            {!solved && (
              <span className="puzzle__time" role="timer" aria-label={`Time ${formatTime(seconds)}`}>
                {formatTime(seconds)}
              </span>
            )}
          </p>
          {!solved && (
            <p className="puzzle__rule">
              {rule}{' '}
              <button type="button" className="puzzle__help" onClick={() => setLesson(true)}>How to play</button>
            </p>
          )}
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
          {motion === 'off-by-device' && (
            <p className="puzzle__motion">
              Animations are off, because this device asks for less motion.{' '}
              <button type="button" className="button button--text" onClick={() => setMotion(true)}>
                Turn on animations
              </button>
            </p>
          )}
        </div>
      </main>
      {lesson && <Lesson info={info} onClose={closeLesson} />}
    </>
  );
}
