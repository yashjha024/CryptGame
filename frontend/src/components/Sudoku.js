import React, { useEffect, useMemo, useRef, useState } from 'react';
import SudokuBoard from './SudokuBoard';
import { Button, Link } from './Shell';
import { currentStreak, formatTime, hintsText, longDate, readGame, recordFinish, resultText, writeGame } from '../game/daily';
import { dailyPuzzle, findConflicts, nextStep, peersOf, SIZES } from '../game/sudoku';
import useToday from '../hooks/useToday';

const saveName = (sizeId) => `sudoku-${sizeId}`;
const matches = (values, solution) => values.every((value, cell) => value === solution[cell]);

/** Today's game for a size, picking up a saved one. Bad saved data starts a new game. */
export function loadSudoku(sizeId, date) {
  const puzzle = dailyPuzzle(sizeId, date);
  const { givens, solution } = puzzle;
  const { n } = SIZES[sizeId];
  const saved = readGame(saveName(sizeId), date);
  const isNumber = (value) => Number.isInteger(value) && value >= 0 && value <= n;
  const count = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);

  const usable =
    Array.isArray(saved?.values) &&
    saved.values.length === givens.length &&
    saved.values.every((value, cell) => isNumber(value) && (!givens[cell] || value === givens[cell]));
  const values = usable ? saved.values : [...givens];
  const notes = givens.map((_, cell) => {
    const list = usable && Array.isArray(saved.notes) ? saved.notes[cell] : null;
    return Array.isArray(list) ? list.filter((value) => value > 0 && isNumber(value)) : [];
  });
  return {
    ...puzzle,
    values,
    notes,
    hints: usable ? count(saved.hints) : 0,
    seconds: usable ? count(saved.seconds) : 0,
    solved: matches(values, solution),
    started: usable && values.some((value, cell) => value !== givens[cell])
  };
}

const HINT_REASONS = {
  box: (value) => `It’s the only place left for ${value} in this box.`,
  row: (value) => `It’s the only place left for ${value} in this row.`,
  column: (value) => `It’s the only place left for ${value} in this column.`,
  square: () => 'Every other number is already in its row, column or box.'
};

const KEY_MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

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
      <Button onClick={share}>Share result</Button>
      <p className="share-note" role="status">{message}</p>
      {message.startsWith('Your browser') && <p className="share-text">{text}</p>}
    </>
  );
}

/** One day's puzzle. The parent remounts it (by key) for another size or date. */
function SudokuGame({ sizeId, date, isToday, onNavigate, onPlayToday }) {
  const size = SIZES[sizeId];
  const { n } = size;
  const [saved] = useState(() => loadSudoku(sizeId, date));
  const { givens, solution } = saved;
  const [game, setGame] = useState({ values: saved.values, notes: saved.notes });
  const [hints, setHints] = useState(saved.hints);
  const [seconds, setSeconds] = useState(saved.seconds);
  const [past, setPast] = useState([]);
  const [selected, setSelected] = useState(() => Math.max(0, saved.values.indexOf(0)));
  const [noting, setNoting] = useState(false);
  const [message, setMessage] = useState('');
  const [wave, setWave] = useState(null);
  const boardRef = useRef(null);
  const resultRef = useRef(null);

  const { values, notes } = game;
  const solved = matches(values, solution);
  const conflicts = useMemo(() => findConflicts(sizeId, values), [sizeId, values]);
  const peers = useMemo(() => new Set(peersOf(sizeId, selected)), [sizeId, selected]);

  const focusCell = (cell) => boardRef.current?.querySelector(`[data-cell="${cell}"]`)?.focus({ preventScroll: true });

  // Ready to type straight away.
  useEffect(() => {
    if (!saved.solved) focusCell(Math.max(0, saved.values.indexOf(0)));
  }, [saved]);

  // The clock stops while the page is hidden.
  useEffect(() => {
    if (solved) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) setSeconds((current) => current + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [solved]);

  useEffect(() => {
    writeGame(saveName(sizeId), date, { values, notes, hints, seconds, solved });
  }, [sizeId, date, values, notes, hints, seconds, solved]);

  useEffect(() => {
    if (!solved || saved.solved) return;
    resultRef.current?.focus({ preventScroll: true });
  }, [solved, saved]);

  const commit = (next, cell) => {
    setPast((list) => [...list, game]);
    setGame(next);
    if (matches(next.values, solution)) {
      // The colour spreads outwards from the last number.
      setWave(next.values.map((_, other) =>
        Math.hypot(Math.floor(other / n) - Math.floor(cell / n), (other % n) - (cell % n)).toFixed(2)));
      setMessage('');
      recordFinish(date);
    } else if (next.values.every(Boolean)) {
      setMessage('Every square is full, but something is wrong. A hint will point to it.');
    }
  };

  const place = (cell, value) => {
    const nextValues = [...values];
    nextValues[cell] = value;
    const around = peersOf(sizeId, cell);
    const nextNotes = notes.map((list, other) => {
      if (other === cell) return [];
      return value && around.includes(other) && list.includes(value) ? list.filter((note) => note !== value) : list;
    });
    commit({ values: nextValues, notes: nextNotes }, cell);
  };

  const enter = (value) => {
    if (solved) return;
    setMessage('');
    if (givens[selected]) {
      setMessage('That number is part of the puzzle. Pick an empty square.');
      return;
    }
    if (!noting) {
      place(selected, values[selected] === value ? 0 : value);
      return;
    }
    const nextValues = [...values];
    nextValues[selected] = 0;
    const list = notes[selected];
    const nextList = list.includes(value) ? list.filter((note) => note !== value) : [...list, value].sort();
    commit({ values: nextValues, notes: notes.map((other, cell) => (cell === selected ? nextList : other)) }, selected);
  };

  const erase = () => {
    if (solved || givens[selected] || (!values[selected] && !notes[selected].length)) return;
    setMessage('');
    place(selected, 0);
  };

  const undo = () => {
    if (solved || !past.length) return;
    setMessage('');
    setGame(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };

  const hint = () => {
    if (solved) return;
    setHints((current) => current + 1);
    const wrong = values.findIndex((value, cell) => value && value !== solution[cell]);
    if (wrong !== -1) {
      setSelected(wrong);
      setMessage(`This ${values[wrong]} is wrong. Try another number here.`);
      return;
    }
    const step = nextStep(sizeId, values);
    setSelected(step.cell);
    setMessage(`This square is ${step.value}. ${HINT_REASONS[step.reason](step.value)}`);
    place(step.cell, step.value);
  };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      }
      return;
    }
    const digit = Number(event.key);
    if (event.key !== ' ' && digit >= 1 && digit <= n) enter(digit);
    else if (['backspace', 'delete', '0'].includes(key)) erase();
    else if (key === 'n') setNoting((on) => !on);
    else return;
    event.preventDefault();
  };

  const onGridKeyDown = (event) => {
    const move = KEY_MOVES[event.key];
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    const row = (Math.floor(selected / n) + move[0] + n) % n;
    const column = ((selected % n) + move[1] + n) % n;
    focusCell(row * n + column);
  };

  const other = SIZES[sizeId === 'classic' ? 'mini' : 'classic'];
  const otherSolved = solved && isToday && loadSudoku(other.id, date).solved;
  const { days } = currentStreak(date);

  return (
    <main className={`page sudoku sudoku--${sizeId}`} onKeyDown={onKeyDown}>
      <div className="sudoku__head">
        <h1>{size.name}</h1>
        <p className="sudoku__meta">
          <span>{longDate(date)}</span>
          {!solved && (
            <span className="sudoku__time" role="timer" aria-label={`Time ${formatTime(seconds)}`}>
              {formatTime(seconds)}
            </span>
          )}
        </p>
        {!solved && (
          <p className="sudoku__rule">
            Fill every row, column and box with the numbers 1 to {n}. None can repeat.
          </p>
        )}
      </div>

      <SudokuBoard
        ref={boardRef}
        sizeId={sizeId}
        givens={givens}
        values={values}
        notes={notes}
        selected={selected}
        peers={peers}
        conflicts={conflicts}
        solved={solved}
        wave={wave}
        onSelect={setSelected}
        onKeyDown={onGridKeyDown}
      />

      <div className="sudoku__side">
        {!isToday && (
          <div className="sudoku__new-day">
            <p>A new day’s puzzle is ready.</p>
            <Button variant="secondary" onClick={onPlayToday}>Play today’s</Button>
          </div>
        )}
        {solved ? (
          <div className="sudoku__result" ref={resultRef} tabIndex={-1}>
            <h2>Solved in {formatTime(seconds)}</h2>
            <p>
              {hints === 0 ? 'You didn’t use any hints.' : `You used ${hintsText(hints)}.`}
              {days > 0 && ` ${days === 1 ? 'That starts a new streak: come back tomorrow to make it 2 days.' : `That’s ${days} days in a row.`}`}
            </p>
            <ShareButton
              text={resultText({ name: size.name, date, seconds, hints, url: `${window.location.origin}${size.path}` })}
            />
            {isToday && (
              <p className="sudoku__next">
                {otherSolved ? (
                  'You’ve finished both of today’s puzzles. New ones arrive at midnight.'
                ) : (
                  <>
                    <Link to={other.path} onNavigate={onNavigate}>Play today’s {other.name}</Link>, or come back after
                    midnight for a new one.
                  </>
                )}
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="pad" role="group" aria-label={noting ? 'Notes' : 'Numbers'}>
              {Array.from({ length: n }, (_, i) => i + 1).map((value) => {
                const done = values.filter((entry) => entry === value).length >= n;
                return (
                  <button
                    key={value}
                    type="button"
                    className={`pad__key ${done ? 'is-done' : ''} ${noting ? 'is-noting' : ''}`}
                    aria-label={done ? `${value}, all placed` : String(value)}
                    onClick={() => enter(value)}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
            <div className="tools">
              <Button variant="secondary" onClick={undo} disabled={!past.length}>Undo</Button>
              <Button variant="secondary" onClick={erase}>Erase</Button>
              <Button variant="secondary" onClick={() => setNoting((on) => !on)} aria-pressed={noting}>Notes</Button>
              <Button variant="secondary" onClick={hint}>Hint</Button>
            </div>
            <p className="sudoku__message" role="status">
              {message || (noting ? 'Notes are on: small numbers to remind you what could go in a square.' : '')}
            </p>
          </>
        )}
      </div>
    </main>
  );
}

export default function Sudoku({ sizeId, onNavigate }) {
  const today = useToday();
  // A puzzle in progress stays put at midnight; the player chooses when to move on.
  const [date, setDate] = useState(today);
  return (
    <SudokuGame
      key={`${sizeId}:${date}`}
      sizeId={sizeId}
      date={date}
      isToday={date === today}
      onNavigate={onNavigate}
      onPlayToday={() => setDate(today)}
    />
  );
}
