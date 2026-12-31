import React, { useEffect, useRef, useState } from 'react';
import { PuzzlePage, Tools } from './DailyGame';
import { addPiece, cellsOf, coveredCount, isQuiltSolved, loadQuilt, nextPiece, pieceProblem, samePiece, SIZE } from '../game/quilt';
import { buzz, nudge, usesKeyboard } from '../hooks/motion';
import useDaily from '../hooks/useDaily';

const rowOf = (cell) => Math.floor(cell / SIZE);
const columnOf = (cell) => cell % SIZE;
const area = ({ row, column, height, width }) => ({
  gridArea: `${row + 1} / ${column + 1} / span ${height} / span ${width}`
});

const edges = ({ row, column, height, width }) => {
  const share = (count) => `${(count / SIZE) * 100}%`;
  return { inset: `${share(row)} ${share(SIZE - column - width)} ${share(SIZE - row - height)} ${share(column)}` };
};

function between(a, b) {
  const row = Math.min(rowOf(a), rowOf(b));
  const column = Math.min(columnOf(a), columnOf(b));
  return { row, column, height: Math.abs(rowOf(a) - rowOf(b)) + 1, width: Math.abs(columnOf(a) - columnOf(b)) + 1 };
}

/** Grid, cloth pieces and clues. */
function QuiltPicture({ clues, pieces, solved, draft, cursor }) {
  return (
    <span className={`quilt ${solved ? 'is-solved' : ''}`} aria-hidden="true">
      {pieces.map((piece, i) => {
        const cells = cellsOf(piece);
        const { cloth } = clues.find((clue) => cells.includes(clue.cell));
        return <span key={`${piece.row}-${piece.column}`} className="quilt__piece" data-cloth={cloth} style={{ ...area(piece), '--i': i }} />;
      })}
      {draft && <span className="quilt__draft" style={edges(draft)} />}
      {clues.map(({ cell, size, shape }) => (
        <span key={cell} className="quilt__clue" style={area({ row: rowOf(cell), column: columnOf(cell), height: 1, width: 1 })}>
          <span data-shape={shape}>{size}</span>
        </span>
      ))}
      {cursor !== undefined && (
        <span className="quilt__cursor" style={area({ row: rowOf(cursor), column: columnOf(cursor), height: 1, width: 1 })} />
      )}
    </span>
  );
}

const MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
const SHAPE_WORDS = { square: ', a square', tall: ', taller than wide', wide: ', wider than tall', any: '' };

export default function Quilt({ info, date, ...page }) {
  const [puzzle] = useState(() => loadQuilt(date));
  const daily = useDaily({ saveName: info.saveName, date, loaded: puzzle, isSolved: isQuiltSolved });
  const { state, solved, commit, say } = daily;
  const { clues, solution } = puzzle;
  const { pieces } = state;
  const boardRef = useRef(null);
  const [cursor, setCursor] = useState(0);
  // First corner of a piece being drawn, and whether a pointer is still down.
  const [corner, setCorner] = useState(null);
  const pressing = useRef(false);
  const firstTap = useRef(false);

  useEffect(() => {
    if (!puzzle.solved && usesKeyboard()) boardRef.current?.focus({ preventScroll: true });
  }, [puzzle]);

  const pieceAt = (cell) => pieces.find((piece) => cellsOf(piece).includes(cell));

  const placeTo = (cell) => {
    const piece = between(corner, cell);
    setCorner(null);
    const problem = pieceProblem(puzzle, piece);
    if (problem) {
      nudge(boardRef.current);
      say(problem);
      return;
    }
    say('');
    buzz();
    commit({ pieces: addPiece(pieces, piece) });
  };

  const remove = (cell) => {
    const piece = pieceAt(cell);
    if (!piece) return false;
    say('Piece removed.');
    commit({ pieces: pieces.filter((other) => other !== piece) });
    return true;
  };

  const cellAt = (event) => {
    const box = boardRef.current.getBoundingClientRect();
    const inside = (value) => Math.min(SIZE - 1, Math.max(0, Math.floor(value * SIZE)));
    return inside((event.clientY - box.top) / box.height) * SIZE + inside((event.clientX - box.left) / box.width);
  };

  const onPointerDown = (event) => {
    if (solved || event.button > 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const cell = cellAt(event);
    pressing.current = true;
    setCursor(cell);
    // A second tap finishes a piece that a first tap began.
    firstTap.current = corner === null;
    if (corner === null) {
      say('');
      setCorner(cell);
    }
  };

  const onPointerMove = (event) => {
    if (pressing.current) setCursor(cellAt(event));
  };

  const onPointerUp = (event) => {
    if (!pressing.current) return;
    pressing.current = false;
    const cell = cellAt(event);
    if (corner === null) return;
    if (cell !== corner) placeTo(cell);
    else if (remove(cell)) setCorner(null);
    else if (firstTap.current) say('Now pick the opposite corner.');
    else {
      setCorner(null);
      say('');
    }
  };

  const onPointerCancel = () => {
    pressing.current = false;
    setCorner(null);
  };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() !== 'z') return;
      setCorner(null);
      daily.undo();
    } else if (MOVES[event.key]) {
      const [row, column] = MOVES[event.key];
      const inside = (value) => Math.min(SIZE - 1, Math.max(0, value));
      setCursor(inside(rowOf(cursor) + row) * SIZE + inside(columnOf(cursor) + column));
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (corner !== null) placeTo(cursor);
      else if (!remove(cursor)) {
        setCorner(cursor);
        say('Now pick the opposite corner.');
      }
    } else if (event.key === 'Escape' && corner !== null) {
      setCorner(null);
      say('');
    } else if (event.key === 'Backspace' || event.key === 'Delete') remove(cursor);
    else return;
    event.preventDefault();
  };

  const hint = () => {
    daily.useHint();
    setCorner(null);
    const wrong = pieces.filter((piece) => !solution.some((other) => samePiece(other, piece)));
    if (wrong.length) {
      commit({ pieces: pieces.filter((piece) => !wrong.includes(piece)) });
      say(wrong.length === 1 ? 'One piece was in the wrong place, so it’s gone.' : `${wrong.length} pieces were in the wrong place, so they’re gone.`);
      return;
    }
    const { piece, clue, choices } = nextPiece(puzzle, pieces);
    say(choices === 1 ? `There’s only one place left for this ${clue.size}.` : `This is where the ${clue.size} goes.`);
    setCursor(clue.cell);
    commit({ pieces: addPiece(pieces, piece) });
  };

  const draft = corner === null ? null : between(corner, cursor);
  const describe = (cell) => {
    const clue = clues.find((other) => other.cell === cell);
    return `Row ${rowOf(cell) + 1}, column ${columnOf(cell) + 1}${clue ? `, number ${clue.size}${SHAPE_WORDS[clue.shape]}` : ''}${pieceAt(cell) ? ', covered' : ''}`;
  };

  return (
    <PuzzlePage
      {...page}
      info={info}
      date={date}
      daily={daily}
      rule="Cover the grid with rectangles. Each one holds a single number, which says how many squares it covers."
      board={
        <>
          <div
            ref={boardRef}
            className="quilt-board"
            role="application"
            tabIndex={0}
            aria-label={`Quilt grid, ${coveredCount(pieces)} of 36 squares covered. ${solved ? '' : describe(cursor)}`}
            aria-describedby="quilt-map"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onKeyDown={onKeyDown}
          >
            <QuiltPicture clues={clues} pieces={pieces} solved={solved} draft={draft} cursor={solved ? undefined : cursor} />
          </div>
          <p id="quilt-map" className="visually-hidden">
            Use the arrow keys to move, and Enter to mark two opposite corners of a piece. Numbers:{' '}
            {clues.map((clue) => describe(clue.cell).replace(', covered', '')).join('; ')}.
          </p>
        </>
      }
    >
      <ul className="quilt-key">
        <li><span data-shape="square">4</span> A square</li>
        <li><span data-shape="tall">4</span> Taller than wide</li>
        <li><span data-shape="wide">4</span> Wider than tall</li>
        <li><span data-shape="any">4</span> Any of these</li>
      </ul>
      <p className="puzzle__how">Drag from corner to corner, or tap two corners. Tap a piece to take it away.</p>
      <Tools
        daily={daily}
        onHint={hint}
        canRestart={pieces.length > 0}
        onRestart={() => { say(''); setCorner(null); commit({ pieces: [] }); }}
      />
      <p className="puzzle__message" role="status">
        {draft && draft.height * draft.width > 1 ? `${draft.height * draft.width} squares` : daily.message}
      </p>
    </PuzzlePage>
  );
}
