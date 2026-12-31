import React, { useEffect, useRef, useState } from 'react';
import { PuzzlePage, Tools } from './DailyGame';
import { canStep, isTrailSolved, loadTrail, SIZE } from '../game/trail';
import useDaily from '../hooks/useDaily';

const rowOf = (cell) => Math.floor(cell / SIZE);
const columnOf = (cell) => cell % SIZE;
const points = (path) => path.map((cell) => `${columnOf(cell) + 0.5},${rowOf(cell) + 0.5}`).join(' ');
const WAYS = { ArrowUp: [-1, 0, 'up'], ArrowDown: [1, 0, 'down'], ArrowLeft: [0, -1, 'left'], ArrowRight: [0, 1, 'right'] };
const wayTo = (from, to) =>
  Object.values(WAYS).find(([row, column]) => rowOf(from) + row === rowOf(to) && columnOf(from) + column === columnOf(to))[2];

/** The grid, walls, line and numbers. Also drawn small on the homepage. */
export function TrailPicture({ numbers, walls, path, solved }) {
  const head = path[path.length - 1];
  return (
    <svg className={`trail ${solved ? 'is-solved' : ''}`} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
      {Array.from({ length: SIZE - 1 }, (_, i) => (
        <path key={i} className="trail__grid" d={`M${i + 1} 0V${SIZE}M0 ${i + 1}H${SIZE}`} />
      ))}
      <polyline className="trail__line" points={points(path.length > 1 ? path : [head, head])} />
      {!solved && <circle className="trail__head" cx={columnOf(head) + 0.5} cy={rowOf(head) + 0.5} r="0.42" />}
      {[...walls].map((key) => {
        const [a, b] = key.split('-').map(Number);
        const row = rowOf(b);
        const column = columnOf(b);
        return <path key={key} className="trail__wall" d={b - a === 1 ? `M${column} ${row}v1` : `M${column} ${row}h1`} />;
      })}
      {numbers.map((cell, i) => (
        <g key={cell} transform={`translate(${columnOf(cell) + 0.5} ${rowOf(cell) + 0.5})`}>
          <circle className="trail__stop" r="0.31" />
          <text className="trail__number" y="0.125">{i + 1}</text>
        </g>
      ))}
    </svg>
  );
}

/** Squares from the end of the line towards a target, for a tap further along or a fast drag. */
function route(from, to) {
  const cells = [];
  let row = rowOf(from);
  let column = columnOf(from);
  while (column !== columnOf(to) || row !== rowOf(to)) {
    if (column !== columnOf(to)) column += Math.sign(columnOf(to) - column);
    else row += Math.sign(rowOf(to) - row);
    cells.push(row * SIZE + column);
  }
  return cells;
}

export default function Trail({ info, date, ...page }) {
  const [puzzle] = useState(() => loadTrail(date));
  const daily = useDaily({ saveName: info.saveName, date, loaded: puzzle, isSolved: isTrailSolved });
  const { state, latest, solved, commit, say } = daily;
  const { numbers, walls, solution } = puzzle;
  const { path } = state;
  const boardRef = useRef(null);
  const drag = useRef(null);
  const last = numbers.length;

  useEffect(() => {
    if (!puzzle.solved) boardRef.current?.focus({ preventScroll: true });
  }, [puzzle]);

  /** Moves the line to a square: back along itself, or onwards. True if it moved. */
  const moveTo = (cell, options) => {
    const current = latest.current.path;
    const at = current.indexOf(cell);
    if (at === current.length - 1) return false;
    if (at !== -1) {
      commit({ path: current.slice(0, at + 1) }, options);
      return true;
    }
    let next = current;
    for (const step of route(current[current.length - 1], cell)) {
      if (!canStep(puzzle, next, step)) break;
      next = [...next, step];
    }
    if (next === current) return false;
    commit({ path: next }, options);
    return true;
  };

  const explain = (cell) => {
    const number = numbers.indexOf(cell);
    const reached = path.filter((other) => numbers.includes(other)).length;
    if (number > reached) say(`Go through ${reached + 1} before ${number + 1}.`);
    else if (number === last - 1) say(`${last} is the end. Fill every other square first.`);
    else say('The line can’t go that way.');
  };

  const cellAt = (event) => {
    const box = boardRef.current.getBoundingClientRect();
    const column = Math.floor(((event.clientX - box.left) / box.width) * SIZE);
    const row = Math.floor(((event.clientY - box.top) / box.height) * SIZE);
    return row >= 0 && column >= 0 && row < SIZE && column < SIZE ? row * SIZE + column : null;
  };

  const onPointerDown = (event) => {
    if (solved || event.button > 0) return;
    const cell = cellAt(event);
    if (cell === null) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    say('');
    const moved = moveTo(cell);
    if (!moved && !path.includes(cell)) explain(cell);
    // The first square of a drag starts a new move; the rest belong to it.
    drag.current = { moved, cell };
  };

  const onPointerMove = (event) => {
    if (!drag.current || isTrailSolved(latest.current)) return;
    const cell = cellAt(event);
    if (cell === null || cell === drag.current.cell) return;
    const moved = moveTo(cell, { sameMove: drag.current.moved });
    drag.current = { moved: drag.current.moved || moved, cell };
  };

  const onPointerUp = () => { drag.current = null; };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    const undoKey = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z';
    if (undoKey) daily.undo();
    else if (event.ctrlKey || event.metaKey) return;
    else if (event.key === 'Backspace') {
      if (path.length > 1) moveTo(path[path.length - 2]);
    } else if (WAYS[event.key]) {
      const [row, column] = WAYS[event.key];
      const head = path[path.length - 1];
      const nextRow = rowOf(head) + row;
      const nextColumn = columnOf(head) + column;
      if (nextRow < 0 || nextColumn < 0 || nextRow >= SIZE || nextColumn >= SIZE) say('That’s the edge of the grid.');
      else {
        const cell = nextRow * SIZE + nextColumn;
        const at = path.indexOf(cell);
        if (at !== -1 && at !== path.length - 2) say('The line has already been there.');
        else if (moveTo(cell)) say('');
        else explain(cell);
      }
    } else return;
    event.preventDefault();
  };

  const hint = () => {
    daily.useHint();
    let good = 0;
    while (good < path.length && path[good] === solution[good]) good += 1;
    if (good < path.length) {
      commit({ path: path.slice(0, good) });
      say('The line had gone wrong, so it’s back to the last square that was right.');
      return;
    }
    say(`Next, go ${wayTo(path[good - 1], solution[good])}.`);
    commit({ path: solution.slice(0, good + 1) });
  };

  const head = path[path.length - 1];
  const place = (cell) => `row ${rowOf(cell) + 1}, column ${columnOf(cell) + 1}`;
  const wallText = [...walls].map((key) => key.split('-').map((cell) => place(Number(cell))).join(' and ')).join('; ');

  return (
    <PuzzlePage
      {...page}
      info={info}
      date={date}
      daily={daily}
      rule={`Draw one line from 1 to ${last}, in order, through every square. Thick lines are walls.`}
      board={
        <>
          <div
            ref={boardRef}
            className="trail-board"
            role="application"
            tabIndex={0}
            aria-label={`Trail grid. The line is at ${place(head)}, ${path.length} of 36 squares filled. Use the arrow keys to draw.`}
            aria-describedby="trail-map"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          >
            <TrailPicture numbers={numbers} walls={walls} path={path} solved={solved} />
          </div>
          <p id="trail-map" className="visually-hidden">
            {numbers.map((cell, i) => `${i + 1} is at ${place(cell)}`).join('; ')}. Walls between: {wallText || 'none'}.
          </p>
        </>
      }
    >
      <p className="puzzle__how">Drag from the end of the line, tap a square, or use the arrow keys. Go back over the line to rub it out.</p>
      <Tools
        daily={daily}
        onHint={hint}
        canRestart={path.length > 1}
        onRestart={() => { say(''); commit({ path: path.slice(0, 1) }); }}
      />
      <p className="puzzle__message" role="status">{daily.message}</p>
    </PuzzlePage>
  );
}
