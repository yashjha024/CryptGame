import React, { useEffect, useRef, useState } from 'react';
import { PuzzlePage, Tools } from './DailyGame';
import { answerFor, isBillSplit, loadBill, PEOPLE, totals } from '../game/splitBill';
import { buzz, usesKeyboard } from '../hooks/motion';
import useDaily from '../hooks/useDaily';

const rupees = (amount) => `₹${amount}`;

/** Once fair, the bill is torn into one receipt each. */
function TornBill({ items, sides, half }) {
  return (
    <div className="torn">
      {[1, 2].map((person) => (
        <div key={person} className="receipt receipt--torn" data-side={person}>
          <h2>{person === 1 ? 'You pay' : 'Friend pays'}</h2>
          <ul>
            {items.map((item, i) => sides[i] === person && (
              <li key={item.name}><span>{item.name}</span> <span>{rupees(item.price)}</span></li>
            ))}
          </ul>
          <p>{rupees(half)}</p>
        </div>
      ))}
    </div>
  );
}

export default function SplitBill({ info, date, ...page }) {
  const [puzzle] = useState(() => loadBill(date));
  const { items } = puzzle;
  const daily = useDaily({ saveName: info.saveName, date, loaded: puzzle, isSolved: ({ sides }) => isBillSplit(items, sides) });
  const { state, solved, commit, say } = daily;
  const { sides } = state;
  const [left, you, friend] = totals(items, sides);
  const gap = Math.abs(you - friend);
  const listRef = useRef(null);
  const total = items.reduce((sum, { price }) => sum + price, 0);

  const rowAt = (index) => listRef.current?.querySelector(`[data-item="${index}"]`);

  useEffect(() => {
    if (!puzzle.solved && usesKeyboard()) rowAt(0)?.focus({ preventScroll: true });
  }, [puzzle]);

  const give = (index, side) => {
    if (solved || sides[index] === side) return;
    say('');
    buzz();
    commit({ sides: sides.map((current, i) => (i === index ? side : current)) });
  };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    const index = Number(event.target.closest?.('[data-item]')?.dataset.item);
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() !== 'z') return;
      daily.undo();
    } else if (Number.isNaN(index)) return;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      rowAt((index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length)?.focus({ preventScroll: true });
    } else if (event.key === 'ArrowLeft') give(index, 1);
    else if (event.key === 'ArrowRight') give(index, 2);
    else if (event.key === 'Backspace' || event.key === 'Delete') give(index, 0);
    else return;
    event.preventDefault();
  };

  const hint = () => {
    daily.useHint();
    const answer = answerFor(puzzle, sides);
    const wrong = sides.findIndex((side, i) => side && side !== answer[i]);
    // Put a mistake right first, then share out the dearest item left.
    const index = wrong !== -1
      ? wrong
      : sides.reduce((best, side, i) => (!side && (best === -1 || items[i].price > items[best].price) ? i : best), -1);
    commit({ sides: sides.map((side, i) => (i === index ? answer[i] : side)) });
    const who = answer[index] === 1 ? 'you' : 'your friend';
    say(wrong !== -1 ? `${items[index].name} belongs with ${who} instead.` : `${items[index].name} goes to ${who}.`);
  };

  return (
    <PuzzlePage
      {...page}
      info={info}
      date={date}
      daily={daily}
      rule="Share everything on the bill so you and your friend pay exactly the same."
      board={
        solved ? (
          <TornBill items={items} sides={sides} half={you} />
        ) : (
          <div className="receipt">
            <div className="receipt__top"><span>You</span> <b>The bill</b> <span>Friend</span></div>
            <ul ref={listRef} className="bill" aria-label={`The bill, ${rupees(total)} in all`} onKeyDown={onKeyDown}>
              {items.map((item, i) => (
                <li key={item.name}>
                  <button
                    type="button"
                    className="bill__item"
                    data-item={i}
                    data-side={sides[i]}
                    aria-label={`${item.name}, ${rupees(item.price)}, ${sides[i] ? `with ${PEOPLE[sides[i]].toLowerCase()}` : 'not shared yet'}`}
                    onClick={() => give(i, (sides[i] + 1) % 3)}
                  >
                    <span>{item.name}</span>
                    <span>{rupees(item.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="receipt__sums">
              <p data-side="1">You <strong>{rupees(you)}</strong></p>
              <p className="receipt__gap">{gap ? `${rupees(gap)} apart` : you ? 'Level' : ''}</p>
              <p data-side="2">Friend <strong>{rupees(friend)}</strong></p>
            </div>
            <div className="receipt__scale" aria-hidden="true">
              <span data-side="1" style={{ width: `${(you / total) * 100}%` }} />
              <span data-side="2" style={{ width: `${(friend / total) * 100}%` }} />
            </div>
          </div>
        )
      }
    >
      <p className="puzzle__how">
        Tap an item to take it yourself. Tap again to give it to your friend, and once more to put it back. On a keyboard,
        use the left and right arrows.
      </p>
      <Tools
        daily={daily}
        onHint={hint}
        canRestart={sides.some(Boolean)}
        onRestart={() => { say(''); commit({ sides: sides.map(() => 0) }); }}
      />
      <p className="puzzle__message" role="status">
        {daily.message || (left === 0 ? `Everything is shared, but you’re ${rupees(gap)} apart. Try swapping something.` : '')}
      </p>
    </PuzzlePage>
  );
}
