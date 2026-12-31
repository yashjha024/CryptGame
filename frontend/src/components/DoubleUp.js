import React, { useEffect, useRef, useState } from 'react';
import { PuzzlePage, Tools } from './DailyGame';
import { Button } from './Shell';
import { areNeighbours, canJoin, countNumbers, finish, isStuck, lastGoodMoves, loadDoubleUp, play, SIZE } from '../game/doubleUp';
import useDaily from '../hooks/useDaily';

const STEPS = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 };
const WORDS = { [-SIZE]: 'up', [SIZE]: 'down', [-1]: 'left', 1: 'right' };

export function DoubleUpPicture({ board }) {
  return (
    <span className={`tiles tiles--preview ${countNumbers(board) === 1 ? 'is-solved' : ''}`} aria-hidden="true">
      {board.map((value, cell) => (
        // eslint-disable-next-line react/no-array-index-key
        <span key={cell} className="tiles__cell">{value > 0 && <span className="tile">{value}</span>}</span>
      ))}
    </span>
  );
}

export default function DoubleUp({ info, date, ...page }) {
  const [puzzle] = useState(() => loadDoubleUp(date));
  const { start, goal } = puzzle;
  const isSolved = ({ moves }) => countNumbers(play(start, moves)) === 1;
  const daily = useDaily({ saveName: info.saveName, date, loaded: puzzle, isSolved });
  const { state, solved, commit, say } = daily;
  const { moves } = state;
  const board = play(start, moves);
  const stuck = isStuck(board);
  const boardRef = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const [held, setHeld] = useState(null);
  const [focused, setFocused] = useState(() => board.findIndex(Boolean));
  const [offset, setOffset] = useState(null);
  const [landed, setLanded] = useState(null);

  const focusCell = (cell) => boardRef.current?.querySelector(`[data-cell="${cell}"]`)?.focus({ preventScroll: true });

  useEffect(() => {
    if (!puzzle.solved) focusCell(puzzle.start.findIndex(Boolean));
  }, [puzzle]);

  const tryJoin = (from, to) => {
    setHeld(null);
    if (canJoin(board, from, to)) {
      say('');
      setLanded(to);
      setFocused(to);
      commit({ moves: [...moves, [from, to]] });
      return;
    }
    if (!board[to]) say('Numbers can’t move onto an empty square.');
    else if (!areNeighbours(from, to)) say('Those two aren’t next to each other.');
    else say(`${board[from]} and ${board[to]} don’t match.`);
  };

  const press = (cell) => {
    if (solved) return;
    if (held === cell) setHeld(null);
    else if (held !== null && board[cell]) {
      // Tapping a number out of reach picks that one up instead.
      if (areNeighbours(held, cell)) tryJoin(held, cell);
      else setHeld(cell);
    } else if (held !== null) tryJoin(held, cell);
    else if (board[cell]) {
      say('');
      setHeld(cell);
    }
  };

  const cellAt = (event) => {
    const box = boardRef.current.getBoundingClientRect();
    const column = Math.floor(((event.clientX - box.left) / box.width) * SIZE);
    const row = Math.floor(((event.clientY - box.top) / box.height) * SIZE);
    return row >= 0 && column >= 0 && row < SIZE && column < SIZE ? row * SIZE + column : null;
  };

  const onPointerDown = (event) => {
    const cell = cellAt(event);
    if (solved || event.button > 0 || cell === null || !board[cell]) return;
    drag.current = { cell, x: event.clientX, y: event.clientY, moving: false };
  };

  const onPointerMove = (event) => {
    const current = drag.current;
    if (!current) return;
    const x = event.clientX - current.x;
    const y = event.clientY - current.y;
    if (!current.moving && Math.hypot(x, y) < 8) return;
    if (!current.moving) {
      current.moving = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setHeld(null);
      say('');
    }
    setOffset({ cell: current.cell, x, y });
  };

  const onPointerUp = (event) => {
    const current = drag.current;
    drag.current = null;
    setOffset(null);
    if (!current?.moving) return;
    // The drag also ends in a click, which must not count as a tap.
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
    const cell = cellAt(event);
    if (cell !== null && cell !== current.cell) tryJoin(current.cell, cell);
  };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() !== 'z') return;
      daily.undo();
    } else if (STEPS[event.key]) {
      const from = held ?? focused;
      const to = from + STEPS[event.key];
      if (to >= 0 && to < SIZE * SIZE && areNeighbours(from, to)) {
        if (held !== null) tryJoin(held, to);
        focusCell(held !== null && !canJoin(board, held, to) ? from : to);
      }
    } else if (event.key === 'Escape' && held !== null) setHeld(null);
    else return;
    event.preventDefault();
  };

  const goBack = () => {
    const good = lastGoodMoves(start, moves);
    commit({ moves: good });
    setHeld(null);
    const back = moves.length - good.length;
    say(`Gone back ${back} ${back === 1 ? 'move' : 'moves'}. You can finish from here.`);
  };

  const hint = () => {
    daily.useHint();
    setHeld(null);
    const route = finish(board);
    if (!route) {
      goBack();
      return;
    }
    const [[from, to]] = route;
    say(`That ${board[from]} goes ${WORDS[to - from]}.`);
    setLanded(to);
    commit({ moves: [...moves, [from, to]] });
  };

  return (
    <PuzzlePage
      {...page}
      info={info}
      date={date}
      daily={daily}
      rule={`Move a number onto a matching one beside it to add them together. Keep going until only ${goal} is left. Empty squares stay empty.`}
      board={
        <div
          ref={boardRef}
          className={`tiles ${solved ? 'is-solved' : ''}`}
          role="group"
          aria-label="Double Up board"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; setOffset(null); }}
          onKeyDown={onKeyDown}
        >
          {board.map((value, cell) => {
            const dragging = offset?.cell === cell;
            const place = `Row ${Math.floor(cell / SIZE) + 1}, column ${(cell % SIZE) + 1}`;
            return (
              <button
                // eslint-disable-next-line react/no-array-index-key
                key={cell}
                type="button"
                className="tiles__cell"
                data-cell={cell}
                tabIndex={cell === focused ? 0 : -1}
                aria-label={`${place}, ${value || 'empty'}`}
                aria-pressed={value ? held === cell : undefined}
                onFocus={() => setFocused(cell)}
                onClick={() => { if (!suppressClick.current) press(cell); }}
              >
                {value > 0 && (
                  <span
                    // A new key replays the landing movement for each join.
                    key={`${value}-${landed === cell ? moves.length : ''}`}
                    className={`tile ${held === cell ? 'is-held' : ''} ${dragging ? 'is-dragging' : ''} ${landed === cell ? 'is-landed' : ''}`}
                    style={dragging ? { transform: `translate(${offset.x}px, ${offset.y}px)` } : undefined}
                  >
                    {value}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      }
    >
      <p className="puzzle__how">Drag a number, or tap it and then the one it should join. On a keyboard, press Enter and then an arrow.</p>
      <Tools
        daily={daily}
        onHint={hint}
        canRestart={moves.length > 0}
        onRestart={() => { say(''); setHeld(null); commit({ moves: [] }); }}
      />
      <p className="puzzle__message" role="status">
        {stuck ? 'No matching neighbours are left, so you’re stuck.' : daily.message}
      </p>
      {stuck && <Button onClick={goBack}>Go back to where it went wrong</Button>}
    </PuzzlePage>
  );
}
