import React, { forwardRef } from 'react';
import { SIZES } from '../game/sudoku';

/** Thick box lines on a square's right and bottom, or 'end'/'last' at the board's own edge. */
function edges({ n, boxRows, boxCols }, cell) {
  const row = Math.floor(cell / n);
  const column = cell % n;
  const names = [];
  if (column === n - 1) names.push('end');
  else if ((column + 1) % boxCols === 0) names.push('right');
  if (row === n - 1) names.push('last');
  else if ((row + 1) % boxRows === 0) names.push('bottom');
  return names.join(' ') || undefined;
}

function look(givens, values, cell, solved) {
  if (solved) return 'is-solved';
  return givens[cell] ? 'is-given' : values[cell] ? 'is-entry' : '';
}

/** Picture of a puzzle and how far the player has got. Decorative. */
export function SudokuPreview({ sizeId, givens, values, solved }) {
  const size = SIZES[sizeId];
  return (
    <span className="board board--preview" style={{ '--n': size.n }} aria-hidden="true">
      {values.map((value, cell) => (
        // eslint-disable-next-line react/no-array-index-key
        <span key={cell} className={`cell ${look(givens, values, cell, solved)}`} data-edge={edges(size, cell)}>
          {value || ''}
        </span>
      ))}
    </span>
  );
}

function describe({ n, cell, value, given, notes, conflict }) {
  const place = `Row ${Math.floor(cell / n) + 1}, column ${(cell % n) + 1}`;
  if (value) return `${place}, ${value}${given ? ', given' : ''}${conflict ? ', repeated' : ''}`;
  return `${place}, ${notes.length ? `notes ${notes.join(' ')}` : 'empty'}`;
}

/** The playable grid. Arrow keys move; only the selected square is in the tab order. */
const SudokuBoard = forwardRef(function SudokuBoard(
  { sizeId, givens, values, notes, selected, peers, conflicts, solved, wave, onSelect, onKeyDown },
  ref
) {
  const size = SIZES[sizeId];
  const { n } = size;
  const chosen = selected === null ? 0 : values[selected];

  return (
    <div
      ref={ref}
      className={`board ${solved ? 'board--solved' : ''}`}
      role="grid"
      aria-label={SIZES[sizeId].name}
      style={{ '--n': n }}
      onKeyDown={onKeyDown}
    >
      {Array.from({ length: n }, (_, row) => (
        <div role="row" className="board__row" key={row}>
          {Array.from({ length: n }, (__, column) => {
            const cell = row * n + column;
            const value = values[cell];
            const cellNotes = notes[cell];
            const conflict = conflicts.has(cell);
            const classes = [
              'cell',
              look(givens, values, cell, solved),
              !solved && cell === selected && 'is-selected',
              !solved && peers.has(cell) && 'is-peer',
              !solved && chosen && value === chosen && 'is-match',
              conflict && 'is-conflict'
            ];
            return (
              <button
                key={cell}
                type="button"
                role="gridcell"
                className={classes.filter(Boolean).join(' ')}
                data-edge={edges(size, cell)}
                data-cell={cell}
                tabIndex={cell === (selected ?? 0) ? 0 : -1}
                aria-selected={cell === selected}
                aria-readonly={Boolean(givens[cell]) || solved}
                aria-invalid={conflict || undefined}
                aria-label={describe({ n, cell, value, given: givens[cell], notes: cellNotes, conflict })}
                style={wave ? { '--delay': wave[cell] } : undefined}
                onClick={() => onSelect(cell)}
                onFocus={() => onSelect(cell)}
              >
                {value ? (
                  <span className="cell__number">{value}</span>
                ) : (
                  cellNotes.length > 0 && (
                    <span className="cell__notes">
                      {Array.from({ length: n }, (___, i) => (
                        <span key={i}>{cellNotes.includes(i + 1) ? i + 1 : ''}</span>
                      ))}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
});

export default SudokuBoard;
