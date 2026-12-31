import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PuzzlePage } from './DailyGame';
import SudokuBoard from './SudokuBoard';
import { Button } from './Shell';
import { completedBy, findConflicts, loadSudoku, nextStep, peersOf, SIZES } from '../game/sudoku';
import { flash, pop, usesKeyboard } from '../hooks/motion';
import useDaily from '../hooks/useDaily';

const HINT_REASONS = {
  box: (value) => `It’s the only place left for ${value} in this box.`,
  row: (value) => `It’s the only place left for ${value} in this row.`,
  column: (value) => `It’s the only place left for ${value} in this column.`,
  square: () => 'Every other number is already in its row, column or box.'
};

const KEY_MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

export default function Sudoku({ info, date, ...page }) {
  const sizeId = info.id;
  const { n } = SIZES[sizeId];
  const [puzzle] = useState(() => loadSudoku(sizeId, date));
  const { givens, solution } = puzzle;
  const isSolved = (state) => state.values.every((value, cell) => value === solution[cell]);
  const daily = useDaily({ saveName: info.saveName, date, loaded: puzzle, isSolved });
  const { state, solved, commit, say } = daily;
  const { values, notes } = state;
  const [selected, setSelected] = useState(() => Math.max(0, values.indexOf(0)));
  const [noting, setNoting] = useState(false);
  const [wave, setWave] = useState(null);
  const boardRef = useRef(null);

  const conflicts = useMemo(() => findConflicts(sizeId, values), [sizeId, values]);
  const peers = useMemo(() => new Set(peersOf(sizeId, selected)), [sizeId, selected]);

  const focusCell = (cell) => boardRef.current?.querySelector(`[data-cell="${cell}"]`)?.focus({ preventScroll: true });

  // Ready to type straight away.
  useEffect(() => {
    if (!puzzle.solved && usesKeyboard()) focusCell(Math.max(0, puzzle.state.values.indexOf(0)));
  }, [puzzle]);

  // Once a number is on the board it pops, and a finished row, column or box glows.
  const placed = useRef(null);
  useEffect(() => {
    const cell = placed.current;
    placed.current = null;
    if (cell === null || !values[cell] || solved) return;
    const square = (other) => boardRef.current?.querySelector(`[data-cell="${other}"]`);
    pop(square(cell)?.firstElementChild);
    new Set(completedBy(sizeId, values, cell)).forEach((other) => {
      flash(square(other), 45 * Math.max(Math.abs(Math.floor(other / n) - Math.floor(cell / n)), Math.abs((other % n) - (cell % n))));
    });
  }, [values, solved, sizeId, n]);

  const change = (next, cell) => {
    placed.current = cell;
    commit(next);
    if (isSolved(next)) {
      // The colour spreads outwards from the last number.
      setWave(next.values.map((_, other) =>
        Math.hypot(Math.floor(other / n) - Math.floor(cell / n), (other % n) - (cell % n)).toFixed(2)));
    } else if (next.values.every(Boolean)) {
      say('Every square is full, but something is wrong. A hint will point to it.');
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
    change({ values: nextValues, notes: nextNotes }, cell);
  };

  const enter = (value) => {
    if (solved) return;
    say('');
    if (givens[selected]) {
      say('That number is part of the puzzle. Pick an empty square.');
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
    change({ values: nextValues, notes: notes.map((other, cell) => (cell === selected ? nextList : other)) }, selected);
  };

  const erase = () => {
    if (solved || givens[selected] || (!values[selected] && !notes[selected].length)) return;
    say('');
    place(selected, 0);
  };

  const hint = () => {
    if (solved) return;
    daily.useHint();
    const wrong = values.findIndex((value, cell) => value && value !== solution[cell]);
    if (wrong !== -1) {
      setSelected(wrong);
      say(`This ${values[wrong]} is wrong. Try another number here.`);
      return;
    }
    const step = nextStep(sizeId, values);
    setSelected(step.cell);
    say(`This square is ${step.value}. ${HINT_REASONS[step.reason](step.value)}`);
    place(step.cell, step.value);
  };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        daily.undo();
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

  return (
    <PuzzlePage
      {...page}
      info={info}
      date={date}
      daily={daily}
      rule={`Fill every row, column and box with the numbers 1 to ${n}. None can repeat.`}
      onKeyDown={onKeyDown}
      board={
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
      }
    >
      <div className="pad" role="group" aria-label={noting ? 'Notes' : 'Numbers'}>
        {Array.from({ length: n }, (_, i) => i + 1).map((value) => {
          const done = values.filter((entry) => entry === value).length >= n;
          return (
            <button
              key={value}
              type="button"
              data-digit={value}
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
        <Button variant="secondary" onClick={daily.undo} disabled={!daily.canUndo}>Undo</Button>
        <Button variant="secondary" onClick={erase}>Erase</Button>
        <Button variant="secondary" onClick={() => setNoting((on) => !on)} aria-pressed={noting}>Notes</Button>
        <Button variant="secondary" onClick={hint}>Hint</Button>
      </div>
      <p className="puzzle__message" role="status">
        {daily.message || (noting ? 'Notes are on: small numbers to remind you what could go in a square.' : '')}
      </p>
    </PuzzlePage>
  );
}
