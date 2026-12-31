import React, { useEffect, useRef, useState } from 'react';
import { PuzzlePage, Tools } from './DailyGame';
import { Button } from './Shell';
import { DEPTH, DRINKS, isFinished, isSorted, isStuck, lastGoodPours, loadChaiSort, playPours, pourSize, solve, topOf, topRun } from '../game/chaiSort';
import { buzz, nudge, prefersStill, usesKeyboard } from '../hooks/motion';
import useDaily from '../hooks/useDaily';

/** What a glass holds, from the top, in words. */
function describe(glass) {
  if (!glass.length) return 'empty';
  if (isFinished(glass)) return `finished, all ${DRINKS[topOf(glass)]}`;
  const runs = [];
  [...glass].reverse().forEach((drink) => {
    const last = runs[runs.length - 1];
    if (last?.drink === drink) last.count += 1;
    else runs.push({ drink, count: 1 });
  });
  return `from the top: ${runs.map(({ drink, count }) => `${count} ${DRINKS[drink]}`).join(', ')}`;
}

export default function ChaiSort({ info, date, ...page }) {
  const [puzzle] = useState(() => loadChaiSort(date));
  const { start } = puzzle;
  const daily = useDaily({ saveName: info.saveName, date, loaded: puzzle, isSolved: ({ pours }) => isSorted(playPours(start, pours)) });
  const { state, solved, commit, say } = daily;
  const { pours } = state;
  const glasses = playPours(start, pours);
  const stuck = isStuck(glasses);
  const boardRef = useRef(null);
  const [held, setHeld] = useState(null);
  const [focused, setFocused] = useState(0);
  // The pour being shown. The glasses themselves have already changed.
  const [showing, setShowing] = useState(null);

  const glassAt = (index) => boardRef.current?.querySelector(`[data-glass="${index}"]`);

  useEffect(() => {
    if (!puzzle.solved && usesKeyboard()) glassAt(0)?.focus({ preventScroll: true });
  }, [puzzle]);

  /** Lifts the glass over the other and tips it. */
  const tip = (from, to) => {
    const source = glassAt(from);
    const target = glassAt(to);
    if (!source?.animate || !target || prefersStill()) return;
    const a = source.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const side = a.left <= b.left ? -1 : 1;
    const x = b.left - a.left + side * a.width * 0.86;
    const y = b.top - a.top - a.height * 0.42;
    const over = `translate(${x}px, ${y}px) rotate(${side * -58}deg)`;
    source.animate(
      [
        { transform: 'translate(0, -14px)', zIndex: 3 },
        { transform: over, zIndex: 3, offset: 0.36 },
        { transform: over, zIndex: 3, offset: 0.7 },
        { transform: 'none', zIndex: 3 }
      ],
      { duration: 620, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' }
    );
  };

  const makePour = (from, to) => {
    const count = pourSize(glasses, from, to);
    tip(from, to);
    setShowing({ from, to, count, drink: topOf(glasses[from]), at: pours.length + 1 });
    buzz();
    commit({ pours: [...pours, [from, to]] });
  };

  const press = (index) => {
    if (solved) return;
    if (held === null) {
      if (!glasses[index].length) say('That glass is empty. Pick one with something in it.');
      else if (isFinished(glasses[index])) say('That one’s finished.');
      else {
        say('');
        setHeld(index);
      }
      return;
    }
    setHeld(null);
    if (index === held) return;
    if (pourSize(glasses, held, index)) {
      say('');
      makePour(held, index);
      return;
    }
    nudge(glassAt(held));
    say(
      glasses[index].length === DEPTH
        ? 'That glass is full.'
        : `Only ${DRINKS[topOf(glasses[held])]} can go on ${DRINKS[topOf(glasses[held])]}, or into an empty glass.`
    );
  };

  const onKeyDown = (event) => {
    if (solved || event.altKey) return;
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() !== 'z') return;
      setHeld(null);
      daily.undo();
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      const next = (focused + (event.key === 'ArrowRight' ? 1 : -1) + glasses.length) % glasses.length;
      glassAt(next)?.focus({ preventScroll: true });
    } else if (event.key === 'Escape' && held !== null) setHeld(null);
    else return;
    event.preventDefault();
  };

  const goBack = () => {
    const good = lastGoodPours(start, pours);
    const back = pours.length - good.length;
    setHeld(null);
    commit({ pours: good });
    say(`Gone back ${back} ${back === 1 ? 'pour' : 'pours'}. You can finish from here.`);
  };

  const hint = () => {
    daily.useHint();
    setHeld(null);
    const route = solve(glasses);
    if (!route) {
      goBack();
      return;
    }
    const [[from, to]] = route;
    say(`Pour the ${DRINKS[topOf(glasses[from])]} from glass ${from + 1} into glass ${to + 1}.`);
    makePour(from, to);
  };

  return (
    <PuzzlePage
      {...page}
      info={info}
      date={date}
      daily={daily}
      rule="Pour until every glass holds just one drink. You can pour onto the same drink, or into an empty glass."
      board={
        <div ref={boardRef} className={`glasses ${solved ? 'is-solved' : ''}`} role="group" aria-label="Glasses" onKeyDown={onKeyDown}>
          {glasses.map((glass, index) => {
            const live = showing && showing.at === pours.length ? showing : null;
            const arriving = live?.to === index ? live.count : 0;
            const finished = isFinished(glass);
            return (
              <button
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                type="button"
                className={`glass ${held === index ? 'is-held' : ''} ${finished ? 'is-finished' : ''}`}
                data-glass={index}
                style={{ '--i': index }}
                tabIndex={index === focused ? 0 : -1}
                aria-label={`Glass ${index + 1}, ${describe(glass)}`}
                aria-pressed={held === index}
                onFocus={() => setFocused(index)}
                onClick={() => press(index)}
              >
                <span className="glass__body">
                  {glass.map((drink, layer) => (
                    <span
                      // eslint-disable-next-line react/no-array-index-key
                      key={`${layer}-${layer >= glass.length - arriving ? live.at : ''}`}
                      className={`layer ${layer >= glass.length - arriving ? 'is-arriving' : ''} ${layer === glass.length - 1 ? 'is-top' : ''}`}
                      data-drink={drink}
                    />
                  ))}
                  {live?.from === index && (
                    <span key={`leaving-${live.at}`} className="layer is-leaving" data-drink={live.drink} style={{ '--count': live.count }} />
                  )}
                </span>
                {arriving > 0 && <span key={`stream-${live.at}`} className="glass__stream" data-drink={live.drink} />}
                {finished && <span className="glass__steam" aria-hidden="true"><span /><span /></span>}
              </button>
            );
          })}
        </div>
      }
    >
      <p className="puzzle__how">Tap a glass, then tap where to pour it. Matching layers on top pour together.</p>
      <Tools
        daily={daily}
        onHint={hint}
        canRestart={pours.length > 0}
        onRestart={() => { say(''); setHeld(null); commit({ pours: [] }); }}
      />
      <p className="puzzle__message" role="status">
        {stuck
          ? 'No pour helps any more, so you’re stuck.'
          : daily.message || (held !== null ? `Holding ${topRun(glasses[held])} ${DRINKS[topOf(glasses[held])]}. Now pick a glass.` : '')}
      </p>
      {stuck && <Button onClick={goBack}>Go back to where it went wrong</Button>}
    </PuzzlePage>
  );
}
