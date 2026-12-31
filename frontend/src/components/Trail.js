import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PuzzlePage, Tools } from './DailyGame';
import { canStep, isTrailSolved, loadTrail, SIZE } from '../game/trail';
import { buzz, nudge, useGlide, usesKeyboard } from '../hooks/motion';
import useDaily from '../hooks/useDaily';

const rowOf = (cell) => Math.floor(cell / SIZE);
const columnOf = (cell) => cell % SIZE;
const WAYS = { ArrowUp: [-1, 0, 'up'], ArrowDown: [1, 0, 'down'], ArrowLeft: [0, -1, 'left'], ArrowRight: [0, 1, 'right'] };
const wayTo = (from, to) =>
  Object.values(WAYS).find(([row, column]) => rowOf(from) + row === rowOf(to) && columnOf(from) + column === columnOf(to))[2];

const pointAt = (cells, at) => {
  const from = cells[Math.floor(at)];
  const to = cells[Math.ceil(at)];
  const part = at % 1;
  const mix = (a, b) => (a + (b - a) * part + 0.5).toFixed(3);
  return [mix(columnOf(from), columnOf(to)), mix(rowOf(from), rowOf(to))];
};

/** The line, in one stretch per number reached. It glides, so it draws itself outside React. */
function TrailLine({ numbers, path, solved, glideRef }) {
  const stretches = useRef([]);
  const tip = useRef(null);
  const glide = useGlide((cells, length) => {
    const stops = numbers.map((cell) => cells.indexOf(cell)).filter((at) => at !== -1 && at <= length);
    stretches.current.forEach((line, i) => {
      if (!line) return;
      const from = stops[i];
      if (from === undefined) {
        line.setAttribute('points', '');
        return;
      }
      const to = stops[i + 1] ?? length;
      const points = [pointAt(cells, from)];
      for (let at = from + 1; at < to; at++) points.push(pointAt(cells, at));
      points.push(pointAt(cells, to));
      line.setAttribute('points', points.join(' '));
    });
    const [x, y] = pointAt(cells, length);
    tip.current?.setAttribute('transform', `translate(${x} ${y})`);
    tip.current?.setAttribute('data-stretch', stops.length - 1);
  });
  if (glideRef) glideRef.current = glide;

  useLayoutEffect(() => glide.to(path), [glide, path]);

  return (
    <>
      {numbers.slice(1).map((cell, i) => (
        <polyline key={cell} className="trail__line" data-stretch={i} ref={(line) => { stretches.current[i] = line; }} />
      ))}
      <g ref={tip} className={`trail__tip ${solved ? 'is-done' : ''}`}><circle r="0.36" /></g>
    </>
  );
}

/** The grid, walls, line and numbers. */
function TrailPicture({ numbers, walls, path, solved, glideRef }) {
  const reached = numbers.filter((cell) => path.includes(cell)).length;
  let stretch = -1;
  return (
    <svg className={`trail ${solved ? 'is-solved' : ''}`} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
      {path.map((cell, i) => {
        if (numbers.includes(cell)) stretch += 1;
        return (
          <rect
            key={cell}
            className="trail__filled"
            data-stretch={Math.min(stretch, numbers.length - 2)}
            style={{ '--i': i }}
            x={columnOf(cell)}
            y={rowOf(cell)}
            width="1"
            height="1"
          />
        );
      })}
      {path.length < SIZE * SIZE && path[path.length - 1] === numbers[numbers.length - 1] &&
        Array.from({ length: SIZE * SIZE }, (_, cell) => cell)
          .filter((cell) => !path.includes(cell))
          .map((cell) => (
            <rect key={cell} className="trail__empty" x={columnOf(cell) + 0.06} y={rowOf(cell) + 0.06} width="0.88" height="0.88" rx="0.12" />
          ))}
      {Array.from({ length: SIZE - 1 }, (_, i) => (
        <path key={i} className="trail__grid" d={`M${i + 1} 0V${SIZE}M0 ${i + 1}H${SIZE}`} />
      ))}
      <TrailLine numbers={numbers} path={path} solved={solved} glideRef={glideRef} />
      {[...walls].map((key) => {
        const [a, b] = key.split('-').map(Number);
        const row = rowOf(b);
        const column = columnOf(b);
        return <path key={key} className="trail__wall" d={b - a === 1 ? `M${column} ${row}v1` : `M${column} ${row}h1`} />;
      })}
      {numbers.map((cell, i) => (
        <g key={cell} transform={`translate(${columnOf(cell) + 0.5} ${rowOf(cell) + 0.5})`}>
          <g className={`trail__stop ${i < reached ? 'is-reached' : ''}`}>
            <circle r="0.31" />
            <text y="0.125">{i + 1}</text>
          </g>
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
  const glideRef = useRef(null);
  const last = numbers.length;

  useEffect(() => {
    if (!puzzle.solved && usesKeyboard()) boardRef.current?.focus({ preventScroll: true });
  }, [puzzle]);

  const countReached = (current) => current.filter((cell) => numbers.includes(cell)).length;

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
    if (countReached(next) > countReached(current)) buzz();
    say('');
    commit({ path: next }, options);
    return true;
  };

  const refuse = (cell) => {
    nudge(boardRef.current);
    const number = numbers.indexOf(cell);
    const reached = countReached(path);
    if (number > reached) say(`Go through ${reached + 1} before ${number + 1}.`);
    else say('The line can’t go that way.');
  };

  /** Where a pointer is, in squares, using the board's place when the press began. */
  const spotAt = (event, box) => ({
    x: ((event.clientX - box.left) / box.width) * SIZE,
    y: ((event.clientY - box.top) / box.height) * SIZE
  });
  const cellAt = ({ x, y }) =>
    x >= 0 && y >= 0 && x < SIZE && y < SIZE ? Math.floor(y) * SIZE + Math.floor(x) : null;

  /** Lets the tip lean towards the pointer between squares, so it stays under the finger. */
  const lean = ({ x, y }) => {
    const current = latest.current.path;
    const end = current[current.length - 1];
    const dx = x - columnOf(end) - 0.5;
    const dy = y - rowOf(end) - 0.5;
    const sideways = Math.abs(dx) > Math.abs(dy);
    const column = columnOf(end) + (sideways ? Math.sign(dx) : 0);
    const row = rowOf(end) + (sideways ? 0 : Math.sign(dy));
    const far = Math.min(0.5, Math.abs(sideways ? dx : dy));
    const cell = row * SIZE + column;
    const inside = row >= 0 && column >= 0 && row < SIZE && column < SIZE;
    if (inside && canStep(puzzle, current, cell)) glideRef.current.to([...current, cell], current.length - 1 + far);
    else if (inside && cell === current[current.length - 2]) {
      glideRef.current.to(current, current.length - 1 - far);
    } else glideRef.current.to(current);
  };

  const onPointerDown = (event) => {
    if (solved || event.button > 0) return;
    const box = boardRef.current.getBoundingClientRect();
    const cell = cellAt(spotAt(event, box));
    if (cell === null) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    say('');
    const moved = moveTo(cell);
    if (!moved && !path.includes(cell)) refuse(cell);
    // The first square of a drag starts a new move; the rest belong to it.
    drag.current = { moved, cell, box };
  };

  const onPointerMove = (event) => {
    if (!drag.current || isTrailSolved(latest.current)) return;
    const spot = spotAt(event, drag.current.box);
    const cell = cellAt(spot);
    if (cell !== null && cell !== drag.current.cell) {
      const moved = moveTo(cell, { sameMove: drag.current.moved });
      drag.current = { ...drag.current, moved: drag.current.moved || moved, cell };
    }
    lean(spot);
  };

  const onPointerUp = () => {
    drag.current = null;
    glideRef.current.to(latest.current.path);
  };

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
        else refuse(cell);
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
  // At the last number with squares still empty: say so, and show which.
  const left = SIZE * SIZE - path.length;
  const early =
    head === numbers[last - 1] && left > 0
      ? `You’ve reached ${last}, but ${left === 1 ? '1 square is' : `${left} squares are`} still empty. Go back and fill ${left === 1 ? 'it' : 'them'}.`
      : '';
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
            <TrailPicture numbers={numbers} walls={walls} path={path} solved={solved} glideRef={glideRef} />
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
      <p className="puzzle__message" role="status">{early || daily.message}</p>
    </PuzzlePage>
  );
}
