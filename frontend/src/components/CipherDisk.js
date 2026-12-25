import React, { useRef, useState } from 'react';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const STEP = 360 / 26;

function Ring({ radius, className }) {
  return ALPHABET.map((letter, index) => (
    <text
      key={letter}
      className={className}
      transform={`rotate(${index * STEP}) translate(0 ${-radius})`}
      textAnchor="middle"
      dominantBaseline="central"
    >
      {letter}
    </text>
  ));
}

/**
 * A working cipher disk. The outer ring is fixed; turning the brass disk by
 * `turn` places slides each inner letter under a different outer one.
 * `turn` is unbounded so the disk always animates the short way round.
 */
function CipherDisk({ turn, onTurn, valueText }) {
  const svgRef = useRef(null);
  const dragRef = useRef(null);
  const [dragDegrees, setDragDegrees] = useState(null);
  const shift = ((turn % 26) + 26) % 26;

  const angleAt = (event) => {
    const box = svgRef.current.getBoundingClientRect();
    const x = event.clientX - (box.left + box.width / 2);
    const y = event.clientY - (box.top + box.height / 2);
    return (Math.atan2(y, x) * 180) / Math.PI;
  };

  const startDrag = (event) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { last: angleAt(event), degrees: turn * STEP };
    setDragDegrees(turn * STEP);
  };

  const moveDrag = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    const angle = angleAt(event);
    // Shortest signed difference, so crossing 180 degrees does not jump.
    const delta = ((angle - drag.last + 540) % 360) - 180;
    drag.last = angle;
    drag.degrees += delta;
    setDragDegrees(drag.degrees);
    onTurn(Math.round(drag.degrees / STEP));
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragDegrees(null);
  };

  const onKeyDown = (event) => {
    const moves = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
    if (event.key in moves) {
      event.preventDefault();
      onTurn(turn + moves[event.key]);
    } else if (event.key === 'Home') {
      event.preventDefault();
      onTurn(turn - shift);
    } else if (event.key === 'End') {
      event.preventDefault();
      onTurn(turn - shift + 25);
    }
  };

  const degrees = dragDegrees === null ? turn * STEP : dragDegrees;

  return (
    <div className="disk">
      <svg ref={svgRef} viewBox="-200 -200 400 400" className="disk__face">
        <circle r="197" className="disk__plate" />
        <g aria-hidden="true">
          <Ring radius={173} className="disk__outer-letter" />
        </g>
        <g
          className={`disk__turning ${dragDegrees === null ? '' : 'is-dragging'}`}
          style={{ transform: `rotate(${degrees}deg)` }}
          role="slider"
          tabIndex={0}
          aria-label="Cipher disk"
          aria-valuemin={0}
          aria-valuemax={25}
          aria-valuenow={shift}
          aria-valuetext={valueText}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
        >
          <circle r="148" className="disk__brass" />
          {ALPHABET.map((letter, index) => (
            <line
              key={letter}
              className="disk__cut"
              x1="0"
              x2="0"
              y1="-148"
              y2="-104"
              transform={`rotate(${(index + 0.5) * STEP})`}
            />
          ))}
          <circle r="104" className="disk__groove" />
          <Ring radius={126} className="disk__inner-letter" />
          {/* Index notch at A, as on a real disk, so the turn is easy to follow. */}
          <path className="disk__notch" d="M-9 -98 L9 -98 L0 -84 Z" />
        </g>
        <text className="disk__shift" textAnchor="middle" dominantBaseline="central" aria-hidden="true">
          {shift}
        </text>
      </svg>
      <div className="disk__buttons">
        <button type="button" className="button button--secondary" onClick={() => onTurn(turn - 1)}>
          Turn left
        </button>
        <button type="button" className="button button--secondary" onClick={() => onTurn(turn + 1)}>
          Turn right
        </button>
      </div>
    </div>
  );
}

export default CipherDisk;
