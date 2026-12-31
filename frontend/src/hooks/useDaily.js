import { useEffect, useRef, useState } from 'react';
import { recordFinish, splitId, writeGame } from '../game/daily';

/** Seconds of play before another hint. The first is free. */
export const HINT_WAIT = 15;

/**
 * State shared by every daily puzzle: moves with undo, the clock, hints used,
 * the message line, saving, and counting the day once it is finished.
 */
export default function useDaily({ saveName, date, loaded, isSolved }) {
  const [state, setState] = useState(loaded.state);
  const [past, setPast] = useState([]);
  const [hints, setHints] = useState(loaded.hints);
  const [seconds, setSeconds] = useState(loaded.seconds);
  // When the last hint was used, on the game's own clock.
  const [hintedAt, setHintedAt] = useState(loaded.hintedAt);
  // Set while something covers the board, such as a lesson.
  const paused = useRef(false);
  const [message, setMessage] = useState('');
  // The latest state, for pointer moves that arrive faster than renders.
  const latest = useRef(state);
  const solved = isSolved(state);

  // The clock stops while the page is hidden.
  useEffect(() => {
    if (solved) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden && !paused.current) setSeconds((current) => current + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [solved]);

  useEffect(() => {
    writeGame(saveName, date, { ...state, hints, seconds, hintedAt, solved });
  }, [saveName, date, state, hints, seconds, hintedAt, solved]);

  /** Makes a move. `sameMove` folds it into the last one, as when a drag goes on. */
  const commit = (next, { sameMove = false } = {}) => {
    const before = latest.current;
    latest.current = next;
    if (!sameMove) setPast((list) => [...list, before]);
    setState(next);
    if (isSolved(next)) {
      setMessage('');
      if (!splitId(date).extra) recordFinish(date);
    }
  };

  const undo = () => {
    if (solved || !past.length) return;
    setMessage('');
    latest.current = past[past.length - 1];
    setState(latest.current);
    setPast(past.slice(0, -1));
  };

  return {
    state,
    latest,
    solved,
    hints,
    seconds,
    message,
    say: setMessage,
    commit,
    undo,
    canUndo: past.length > 0,
    paused,
    loaded,
    hintWait: hintedAt === null ? 0 : Math.max(0, hintedAt + HINT_WAIT - seconds),
    useHint: () => {
      setHints((current) => current + 1);
      setHintedAt(seconds);
    }
  };
}
