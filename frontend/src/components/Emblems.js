import React from 'react';

/*
 * One bold drawing per daily game, for the homepage. `state` colours it: ink
 * for new, brass for started, violet for solved. The tile says the same in words.
 */

const Digit = ({ x, y, size = 34, solid = false, children }) => (
  <text className={solid ? 'emblem__on-mark' : 'emblem__digit'} x={x} y={y + size * 0.35} fontSize={size}>
    {children}
  </text>
);

const Trail = () => (
  <>
    <path className="emblem__line" d="M22 98V38a16 16 0 0 1 32 0v44a16 16 0 0 0 32 0V22" transform="translate(1 0)" />
    <circle className="emblem__stop" cx="23" cy="97" r="17" />
    <Digit x={23} y={97} size={22}>1</Digit>
    <circle className="emblem__stop" cx="87" cy="23" r="17" />
    <Digit x={87} y={23} size={22}>2</Digit>
  </>
);

const DoubleUp = () => (
  <>
    <rect className="emblem__outline" fill="none" x="6" y="6" width="50" height="50" rx="6" />
    <Digit x={31} y={31}>2</Digit>
    <rect className="emblem__outline" fill="none" x="64" y="6" width="50" height="50" rx="6" />
    <Digit x={89} y={31}>2</Digit>
    <rect className="emblem__mark" x="4" y="64" width="112" height="52" rx="6" />
    <Digit x={60} y={90} size={42} solid>4</Digit>
  </>
);

const Quilt = () => (
  <>
    <defs>
      <pattern id="emblem-stripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect className="emblem__mark" width="4" height="10" />
      </pattern>
      <pattern id="emblem-dots" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle className="emblem__mark" cx="6" cy="6" r="2.6" />
      </pattern>
    </defs>
    <rect className="emblem__mark" x="4" y="4" width="70" height="42" rx="3" />
    <rect className="emblem__outline" fill="url(#emblem-stripes)" x="80" y="6" width="34" height="66" rx="2" />
    <rect className="emblem__outline" fill="url(#emblem-dots)" x="6" y="52" width="34" height="62" rx="2" />
    <rect className="emblem__outline" fill="none" x="46" y="52" width="28" height="20" rx="2" />
    <rect className="emblem__mark" x="46" y="78" width="70" height="38" rx="3" />
  </>
);

const Sudoku = () => (
  <>
    <rect className="emblem__outline" fill="none" x="6" y="6" width="108" height="108" rx="4" />
    <rect className="emblem__mark" x="42" y="42" width="36" height="36" />
    <path className="emblem__grid" d="M42 6v108M78 6v108M6 42h108M6 78h108" />
    <Digit x={24} y={24} size={25}>5</Digit>
    <Digit x={96} y={24} size={25}>3</Digit>
    <Digit x={60} y={60} size={25} solid>9</Digit>
    <Digit x={24} y={96} size={25}>7</Digit>
  </>
);

const Mini = () => (
  <>
    <rect className="emblem__outline" fill="none" x="6" y="24" width="108" height="72" rx="4" />
    <rect className="emblem__mark" x="78" y="60" width="36" height="36" />
    <path className="emblem__grid" d="M42 24v72M78 24v72M6 60h108" />
    <Digit x={24} y={42} size={25}>2</Digit>
    <Digit x={60} y={78} size={25}>4</Digit>
    <Digit x={96} y={78} size={25} solid>6</Digit>
  </>
);

const DRAWINGS = { trail: Trail, 'double-up': DoubleUp, quilt: Quilt, classic: Sudoku, mini: Mini };

export default function Emblem({ game, state }) {
  const Drawing = DRAWINGS[game];
  return (
    <svg className={`emblem emblem--${state}`} viewBox="4 4 112 112" aria-hidden="true">
      <Drawing />
    </svg>
  );
}
