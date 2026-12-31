import React, { useId } from 'react';

/*
 * One bold drawing per daily game, in that game's colours. A tick marks a
 * solved one; whatever shows it also says so in words.
 */

const Digit = ({ x, y, size = 34, tone = 'ink', children }) => (
  <text className={`emblem__${tone}`} x={x} y={y + size * 0.35} fontSize={size}>
    {children}
  </text>
);

const Trail = ({ id }) => (
  <>
    <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="23" y1="0" x2="87" y2="0">
        <stop offset="0" stopColor="#e0245e" />
        <stop offset="1" stopColor="#6650df" />
      </linearGradient>
    </defs>
    <path className="emblem__line" stroke={`url(#${id})`} d="M23 98V38a16 16 0 0 1 32 0v44a16 16 0 0 0 32 0V22" />
    <circle fill="#fff" stroke="#e0245e" strokeWidth="4" cx="23" cy="97" r="17" />
    <Digit x={23} y={97} size={22} tone="dark">1</Digit>
    <circle fill="#fff" stroke="#6650df" strokeWidth="4" cx="87" cy="23" r="17" />
    <Digit x={87} y={23} size={22} tone="dark">2</Digit>
  </>
);

const DoubleUp = () => (
  <>
    <rect fill="#ffd94f" x="4" y="4" width="53" height="53" rx="8" />
    <Digit x={30.5} y={30.5} tone="dark">2</Digit>
    <rect fill="#ffd94f" x="63" y="4" width="53" height="53" rx="8" />
    <Digit x={89.5} y={30.5} tone="dark">2</Digit>
    <rect fill="#fb7f45" x="4" y="63" width="112" height="53" rx="8" />
    <Digit x={60} y={89.5} size={42} tone="dark">4</Digit>
  </>
);

const Quilt = ({ id }) => (
  <>
    <defs>
      <pattern id={`${id}-stripes`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect fill="#55a5de" width="10" height="10" />
        <rect fill="#3f7eb0" width="3" height="10" />
      </pattern>
      <pattern id={`${id}-dots`} width="12" height="12" patternUnits="userSpaceOnUse">
        <rect fill="#62b877" width="12" height="12" />
        <circle fill="#478a5c" cx="6" cy="6" r="2.4" />
      </pattern>
    </defs>
    <rect fill="#f27a5e" x="4" y="4" width="70" height="42" rx="5" />
    <rect fill={`url(#${id}-stripes)`} x="79" y="4" width="37" height="69" rx="5" />
    <rect fill={`url(#${id}-dots)`} x="4" y="51" width="37" height="65" rx="5" />
    <rect fill="#8653c0" x="46" y="51" width="28" height="22" rx="5" />
    <rect fill="#f3bf45" x="46" y="78" width="70" height="38" rx="5" />
  </>
);

const ChaiSort = () => (
  <>
    <path fill="#cf2f63" d="M30 84h60l-3 22a10 10 0 0 1-10 8H43a10 10 0 0 1-10-8z" />
    <path fill="#86b84c" d="M27 60h66l-3 24H30z" />
    <path fill="#b9672c" d="M24 36h72l-3 24H27z" />
    <path className="emblem__glass" d="M20 18l12 88a10 10 0 0 0 10 8h36a10 10 0 0 0 10-8l12-88z" />
    <path fill="#fff" fillOpacity="0.4" d="M34 42h9l6 62h-7z" />
  </>
);

const SplitBill = () => (
  <>
    <path fill="#fffdf8" d="M12 8h44v98l-7-7-8 8-7-8-7 8-8-8-7 7z" transform="rotate(-5 34 60)" />
    <path fill="#fffdf8" d="M64 8h44v98l-7-7-8 8-7-8-7 8-8-8-7 7z" transform="rotate(5 86 60)" />
    <g fill="#2563c9" transform="rotate(-5 34 60)">
      <rect x="20" y="20" width="28" height="9" rx="4" />
      <rect x="20" y="36" width="20" height="9" rx="4" />
      <rect x="20" y="66" width="28" height="18" rx="5" />
    </g>
    <g fill="#d8641c" transform="rotate(5 86 60)">
      <rect x="72" y="20" width="20" height="9" rx="4" />
      <rect x="72" y="36" width="28" height="9" rx="4" />
      <rect x="72" y="66" width="28" height="18" rx="5" />
    </g>
  </>
);

const Cables = () => (
  <>
    <rect fill="#10162f" x="4" y="4" width="112" height="112" rx="14" />
    <path fill="none" stroke="#ffd84a" strokeWidth="10" strokeLinejoin="round" d="M32 88H60V32H88" />
    <path fill="none" stroke="#7482b5" strokeWidth="10" d="M88 116V88" />
    <circle fill="#ffd84a" fillOpacity="0.3" cx="88" cy="32" r="22" />
    <circle fill="#fff6cf" stroke="#ffd84a" strokeWidth="5" cx="88" cy="32" r="12" />
    <circle fill="#2b3664" stroke="#7482b5" strokeWidth="5" cx="88" cy="86" r="12" />
    <rect fill="#ffd84a" x="16" y="72" width="32" height="32" rx="8" />
    <path fill="#10162f" d="M35 76L25 90H32L30 100L40 86H33Z" />
  </>
);

const Sudoku = () => (
  <>
    <rect className="emblem__paper" x="6" y="6" width="108" height="108" rx="8" />
    <rect className="emblem__game" x="42" y="42" width="36" height="36" />
    <path className="emblem__grid" d="M42 6v108M78 6v108M6 42h108M6 78h108" />
    <Digit x={24} y={24} size={25}>5</Digit>
    <Digit x={96} y={24} size={25}>3</Digit>
    <Digit x={60} y={60} size={25} tone="on-game">9</Digit>
    <Digit x={24} y={96} size={25}>7</Digit>
  </>
);

const Mini = () => (
  <>
    <rect className="emblem__paper" x="6" y="24" width="108" height="72" rx="8" />
    <rect className="emblem__game" x="42" y="60" width="36" height="36" />
    <path className="emblem__grid" d="M42 24v72M78 24v72M6 60h108" />
    <Digit x={24} y={42} size={25}>2</Digit>
    <Digit x={60} y={78} size={25} tone="on-game">6</Digit>
    <Digit x={96} y={42} size={25}>4</Digit>
  </>
);

const DRAWINGS = {
  trail: Trail,
  'double-up': DoubleUp,
  quilt: Quilt,
  'chai-sort': ChaiSort,
  'split-the-bill': SplitBill,
  cables: Cables,
  classic: Sudoku,
  mini: Mini
};

export default function Emblem({ game, solved }) {
  const Drawing = DRAWINGS[game];
  const id = `emblem${useId().replace(/:/g, '')}`;
  return (
    <svg className="emblem" data-game={game} viewBox="4 4 112 112" aria-hidden="true">
      <Drawing id={id} />
      {solved && (
        <g className="emblem__tick">
          <circle cx="98" cy="98" r="17" />
          <path d="M90 98.5l6 6 11-12" />
        </g>
      )}
    </svg>
  );
}
