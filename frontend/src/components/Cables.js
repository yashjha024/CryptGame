import React, { useEffect, useRef, useState } from 'react';
import { PuzzlePage, Tools } from './DailyGame';
import { endsOf, isWired, loadCables, nextTile, poweredBy, SIZE, SOURCE, turned, WAYS, wiresAfter } from '../game/cables';
import { buzz, nudge, usesKeyboard } from '../hooks/motion';
import useDaily from '../hooks/useDaily';

const STEPS = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 };
const ENDS = { 1: 'M50 50V-2', 2: 'M50 50H102', 4: 'M50 50V102', 8: 'M50 50H-2' };

/** A tile as first dealt; the whole tile is then turned. */
function Wires({ wires, isSource }) {
  const lines = WAYS.filter(({ bit }) => wires & bit).map(({ bit }) => ENDS[bit]).join('');
  return (
    <>
      <path className="cable__wire" d={lines} />
      {!isSource && endsOf(wires) > 1 && <circle className="cable__joint" cx="50" cy="50" r="9" />}
    </>
  );
}

const wayNames = (wires) => WAYS.filter(({ bit }) => wires & bit).map(({ name }) => name).join(' and ');

export default function Cables({ info, date, ...page }) {
  const [puzzle] = useState(() => loadCables(date));
  const { start, solution } = puzzle;
  const daily = useDaily({ saveName: info.saveName, date, loaded: puzzle, isSolved: ({ turns }) => isWired(wiresAfter(start, turns)) });
  const { state, solved, commit, say } = daily;
  const { turns, pinned } = state;
  const wires = wiresAfter(start, turns);
  const lit = poweredBy(wires);
  const boardRef = useRef(null);
  const [focused, setFocused] = useState(SOURCE);

  const tileAt = (cell) => boardRef.current?.querySelector(`[data-tile="${cell}"]`);

  useEffect(() => {
    if (!puzzle.solved && usesKeyboard()) tileAt(SOURCE)?.focus({ preventScroll: true });
  }, [puzzle]);

  const turn = (cell) => {
    if (solved) return;
    if (pinned.includes(cell)) {
      nudge(tileAt(cell));
      say('That tile is already right, so it’s pinned.');
      return;
    }
    say('');
    const next = turns.map((count, i) => (i === cell ? count + 1 : count));
    if (poweredBy(wiresAfter(start, next)).size > lit.size) buzz();
    commit({ turns: next, pinned });
  };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() !== 'z') return;
      daily.undo();
    } else if (STEPS[event.key]) {
      const sideways = Math.abs(STEPS[event.key]) === 1;
      const next = focused + STEPS[event.key];
      const inside = next >= 0 && next < SIZE * SIZE && (!sideways || Math.floor(next / SIZE) === Math.floor(focused / SIZE));
      if (inside) tileAt(next)?.focus({ preventScroll: true });
    } else return;
    event.preventDefault();
  };

  const hint = () => {
    daily.useHint();
    const cell = nextTile(puzzle, wires);
    let count = turns[cell];
    while (turned(start[cell], count) !== solution[cell]) count += 1;
    say(`Row ${Math.floor(cell / SIZE) + 1}, column ${(cell % SIZE) + 1} goes this way. It’s pinned now.`);
    commit({ turns: turns.map((was, i) => (i === cell ? count : was)), pinned: [...pinned, cell] });
  };

  return (
    <PuzzlePage
      {...page}
      info={info}
      date={date}
      daily={daily}
      rule="Turn the tiles until power reaches every lamp, with no loose ends."
      board={
        <div ref={boardRef} className={`cables ${solved ? 'is-solved' : ''}`} role="group" aria-label={`Tiles, ${lit.size} of ${SIZE * SIZE} have power`} onKeyDown={onKeyDown}>
          {start.map((tile, cell) => {
            const lamp = endsOf(tile) === 1 && cell !== SOURCE;
            const far = Math.abs((cell % SIZE) - 2) + Math.abs(Math.floor(cell / SIZE) - 2);
            return (
              <button
                // eslint-disable-next-line react/no-array-index-key
                key={cell}
                type="button"
                className={`cable ${lit.has(cell) ? 'is-lit' : ''} ${pinned.includes(cell) ? 'is-pinned' : ''}`}
                data-tile={cell}
                style={{ '--far': far }}
                tabIndex={cell === focused ? 0 : -1}
                aria-label={`Row ${Math.floor(cell / SIZE) + 1}, column ${(cell % SIZE) + 1}, ${cell === SOURCE ? 'power, ' : lamp ? 'lamp, ' : ''}wires ${wayNames(wires[cell])}, ${lit.has(cell) ? 'on' : 'off'}${pinned.includes(cell) ? ', pinned' : ''}`}
                onFocus={() => setFocused(cell)}
                onClick={() => turn(cell)}
              >
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <g className="cable__turning" style={{ transform: `rotate(${turns[cell] * 90}deg)` }}>
                    <Wires wires={tile} isSource={cell === SOURCE} />
                  </g>
                  {lamp && <><circle className="cable__glow" cx="50" cy="50" r="40" /><circle className="cable__lamp" cx="50" cy="50" r="21" /></>}
                  {cell === SOURCE && (
                    <>
                      <rect className="cable__source" x="24" y="24" width="52" height="52" rx="12" />
                      <path className="cable__bolt" d="M54 30L38 54H49L46 70L62 46H51Z" />
                    </>
                  )}
                </svg>
              </button>
            );
          })}
        </div>
      }
    >
      <p className="puzzle__how">Tap a tile to turn it. Wires light up once they’re joined to the power in the middle.</p>
      <Tools
        daily={daily}
        onHint={hint}
        canRestart={turns.some(Boolean)}
        onRestart={() => { say(''); commit({ turns: turns.map(() => 0), pinned: [] }); }}
      />
      <p className="puzzle__message" role="status">{daily.message}</p>
    </PuzzlePage>
  );
}
