import React, { useEffect, useRef, useState } from 'react';
import { lessonFor } from './lessons';
import { Button, Dialog } from './Shell';
import { buzz, nudge } from '../hooks/motion';

const Hand = () => (
  <svg className="lesson__hand" viewBox="0 0 48 56" aria-hidden="true">
    <path d="M17 5a5 5 0 0 1 10 0v17l12 3a7 7 0 0 1 5 8l-2 12a9 9 0 0 1-9 8H22a10 10 0 0 1-8-4L4 36a4.5 4.5 0 0 1 7-6l6 6z" />
  </svg>
);

/** Teaches a game by having the player tap through a tiny one. */
export default function Lesson({ info, onClose }) {
  const { grid, steps } = lessonFor(info.id);
  const [at, setAt] = useState(0);
  const step = steps[at];
  const last = at === steps.length - 1;
  const boardRef = useRef(null);
  const nextRef = useRef(null);

  // After the game behind has had its turn to take focus.
  useEffect(() => {
    const timer = setTimeout(() => nextRef.current?.focus({ preventScroll: true }), 0);
    return () => clearTimeout(timer);
  }, [at]);

  const percent = (value, of) => `${(value / of) * 100}%`;

  return (
    <Dialog open onClose={onClose} title={`How to play ${info.name}`} className="dialog--lesson">
      <p className="lesson__say" role="status">{step.say}</p>
      <div className="lesson__stage" data-lesson={info.id}>
        {/* A tap anywhere else points back to the hand. */}
        <div
          ref={boardRef}
          className="lesson__board"
          onClick={(event) => { if (!last && !event.target.closest('button')) nudge(boardRef.current); }}
        >
          {step.board}
          {step.tap && (
            <button
              ref={nextRef}
              key={at}
              type="button"
              className="lesson__tap"
              aria-label={`Do this step. ${step.say}`}
              style={{
                left: percent(step.tap[0], grid[0]),
                top: percent(step.tap[1], grid[1]),
                width: percent(step.tap[2], grid[0]),
                height: percent(step.tap[3], grid[1])
              }}
              onClick={() => {
                buzz();
                setAt(at + 1);
              }}
            >
              <Hand />
            </button>
          )}
        </div>
      </div>
      <div className="lesson__end">
        <span className="lesson__dots" role="img" aria-label={`Step ${at + 1} of ${steps.length}`}>
          {steps.map((one, i) => <span key={one.say} className={i <= at ? 'is-done' : ''} />)}
        </span>
        {last ? (
          <button ref={nextRef} type="button" className="button button--primary" onClick={onClose}>Play {info.name}</button>
        ) : (
          <Button variant="text" onClick={onClose}>Skip</Button>
        )}
      </div>
    </Dialog>
  );
}
