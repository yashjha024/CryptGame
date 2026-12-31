import React from 'react';

/*
 * A short practice for each game. Every step says one thing, shows the board,
 * and has one place to tap: `tap` is [column, row, width, height] on that
 * lesson's own grid. The last step has no tap: it shows what winning looks like.
 * Boards use the games' own styles, so practice looks like the real thing.
 */

const cellTap = (size) => (cell) => [cell % size, Math.floor(cell / size), 1, 1];

/* ---------- Trail ---------- */

const at = (cell) => `${(cell % 3) + 0.5},${Math.floor(cell / 3) + 0.5}`;
const STOPS = [0, 4, 8];

function TrailBoard({ path, missed = false }) {
  const stretches = [0, 1].map((i) => {
    const from = path.indexOf(STOPS[i]);
    if (from === -1) return [];
    const to = path.indexOf(STOPS[i + 1]);
    return path.slice(from, to === -1 ? undefined : to + 1);
  });
  return (
    <span className="trail-board">
      <svg className="trail" viewBox="0 0 3 3" aria-hidden="true">
        {path.map((cell, i) => (
          <rect key={cell} className="trail__filled" data-stretch={i > path.indexOf(4) && path.includes(4) ? 4 : 0} x={cell % 3} y={Math.floor(cell / 3)} width="1" height="1" />
        ))}
        {missed && [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((cell) => !path.includes(cell)).map((cell) => (
          <rect key={cell} className="trail__empty" x={(cell % 3) + 0.06} y={Math.floor(cell / 3) + 0.06} width="0.88" height="0.88" rx="0.12" />
        ))}
        <path className="trail__grid" d="M1 0V3M2 0V3M0 1H3M0 2H3" />
        {stretches.map((cells, i) => cells.length > 1 && (
          <polyline key={STOPS[i]} className="trail__line" data-stretch={i * 4} points={cells.map(at).join(' ')} />
        ))}
        {STOPS.map((cell, i) => (
          <g key={cell} transform={`translate(${at(cell).replace(',', ' ')})`}>
            <g className={`trail__stop ${path.includes(cell) ? 'is-reached' : ''}`}>
              <circle r="0.31" />
              <text y="0.125">{i + 1}</text>
            </g>
          </g>
        ))}
      </svg>
    </span>
  );
}

const trailTap = cellTap(3);
const trail = {
  grid: [3, 3],
  steps: [
    { say: 'Draw one line through the numbers, in order. Start at 1 and tap 2.', board: <TrailBoard path={[0]} />, tap: trailTap(4) },
    { say: 'Now carry on to 3.', board: <TrailBoard path={[0, 1, 4]} />, tap: trailTap(8) },
    {
      say: 'All joined, but 4 squares are still empty. You only win when every square is filled. Tap 1 to go back.',
      board: <TrailBoard path={[0, 1, 4, 7, 8]} missed />,
      tap: trailTap(0)
    },
    { say: 'This time take the long way round. Tap the corner.', board: <TrailBoard path={[0]} />, tap: trailTap(2) },
    { say: 'Go through 2 and out to the side.', board: <TrailBoard path={[0, 1, 2]} />, tap: trailTap(3) },
    { say: 'Now finish at 3.', board: <TrailBoard path={[0, 1, 2, 5, 4, 3]} />, tap: trailTap(8) },
    { say: 'Every square is filled, and the numbers are in order. That’s a win.', board: <TrailBoard path={[0, 1, 2, 5, 4, 3, 6, 7, 8]} /> }
  ]
};

/* ---------- Double Up ---------- */

const WARMTH = { 2: 1, 4: 2, 8: 3 };

function TilesBoard({ values, held }) {
  return (
    <span className="tiles" style={{ gridTemplate: 'repeat(2, minmax(0, 1fr)) / repeat(3, minmax(0, 1fr))', aspectRatio: '3 / 2' }}>
      {values.map((value, cell) => (
        // eslint-disable-next-line react/no-array-index-key
        <span key={cell} className="tiles__cell">
          {value > 0 && <span key={value} className={`tile ${held === cell ? 'is-held' : ''}`} data-warmth={WARMTH[value]}>{value}</span>}
        </span>
      ))}
    </span>
  );
}

const tilesTap = cellTap(3);
const doubleUp = {
  grid: [3, 2],
  steps: [
    { say: 'Join matching numbers until only one is left. Tap this 2 to pick it up.', board: <TilesBoard values={[2, 2, 0, 0, 4, 0]} />, tap: tilesTap(0) },
    { say: 'Now tap the matching 2 right beside it.', board: <TilesBoard values={[2, 2, 0, 0, 4, 0]} held={0} />, tap: tilesTap(1) },
    { say: 'They added up to 4. The square it left stays empty, so choose your order with care. Pick up this 4.', board: <TilesBoard values={[0, 4, 0, 0, 4, 0]} />, tap: tilesTap(1) },
    { say: 'And drop it on the other 4.', board: <TilesBoard values={[0, 4, 0, 0, 4, 0]} held={1} />, tap: tilesTap(4) },
    { say: 'Just one number left. That’s a win.', board: <TilesBoard values={[0, 0, 0, 0, 8, 0]} /> }
  ]
};

/* ---------- Quilt ---------- */

const CLUES = [[0, 4, 'square'], [5, 3, 'tall'], [7, 2, 'any']];
const PIECES = { a: ['1 / 1 / span 2 / span 2', 0], b: ['1 / 3 / span 3 / span 1', 3], c: ['3 / 1 / span 1 / span 2', 2] };

function QuiltBoard({ pieces = '', corner }) {
  return (
    <span className="quilt-board" style={{ '--unit': 'calc(var(--board) / 3.6)' }}>
      <span className="quilt quilt--lesson">
        {[...pieces].map((id) => <span key={id} className="quilt__piece" data-cloth={PIECES[id][1]} style={{ gridArea: PIECES[id][0] }} />)}
        {corner !== undefined && <span className="lesson__corner" style={{ gridArea: `${Math.floor(corner / 3) + 1} / ${(corner % 3) + 1}` }} />}
        {CLUES.map(([cell, size, shape]) => (
          <span key={cell} className="quilt__clue" style={{ gridArea: `${Math.floor(cell / 3) + 1} / ${(cell % 3) + 1}` }}>
            <span data-shape={shape}>{size}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

const quiltTap = cellTap(3);
const quilt = {
  grid: [3, 3],
  steps: [
    { say: 'Each number needs a piece of cloth that covers exactly that many squares. For the 4, tap this corner.', board: <QuiltBoard />, tap: quiltTap(0) },
    { say: 'Now tap the opposite corner. Two across and two down makes 4.', board: <QuiltBoard corner={0} />, tap: quiltTap(4) },
    { say: 'The 3 has a tall frame, so its piece is tall. Tap the top.', board: <QuiltBoard pieces="a" />, tap: quiltTap(2) },
    { say: 'And the bottom.', board: <QuiltBoard pieces="a" corner={2} />, tap: quiltTap(8) },
    { say: 'Two squares are left, just right for the 2. Tap one end.', board: <QuiltBoard pieces="ab" />, tap: quiltTap(6) },
    { say: 'And the other end.', board: <QuiltBoard pieces="ab" corner={6} />, tap: quiltTap(7) },
    { say: 'The whole grid is covered, with one number in each piece. That’s a win.', board: <QuiltBoard pieces="abc" /> }
  ]
};

/* ---------- Chai Sort ---------- */

function GlassesBoard({ glasses, held }) {
  return (
    <span className="glasses glasses--lesson">
      {glasses.map((glass, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <span key={i} className={`glass ${held === i ? 'is-held' : ''} ${glass.length === 4 && new Set(glass).size === 1 ? 'is-finished' : ''}`}>
          <span className="glass__body">
            {[...glass].map((drink, layer) => (
              // eslint-disable-next-line react/no-array-index-key
              <span key={`${layer}${drink}`} className={`layer ${layer === glass.length - 1 ? 'is-top' : ''}`} data-drink={drink} />
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

const glassTap = (index) => [index, 0, 1, 1];
const chaiSort = {
  grid: [3, 1],
  steps: [
    { say: 'Sort the drinks so each glass holds just one. Tap this glass to pick it up.', board: <GlassesBoard glasses={['0011', '1100', '']} />, tap: glassTap(1) },
    { say: 'Only the top drink pours. Tap the empty glass to pour it there.', board: <GlassesBoard glasses={['0011', '1100', '']} held={1} />, tap: glassTap(2) },
    { say: 'Now the green is on top in both. Pick up the first glass.', board: <GlassesBoard glasses={['0011', '11', '00']} />, tap: glassTap(0) },
    { say: 'You can pour onto the same drink. Tap the green.', board: <GlassesBoard glasses={['0011', '11', '00']} held={0} />, tap: glassTap(1) },
    { say: 'One more. Pick up the last glass.', board: <GlassesBoard glasses={['00', '1111', '00']} />, tap: glassTap(2) },
    { say: 'And pour it onto its match.', board: <GlassesBoard glasses={['00', '1111', '00']} held={2} />, tap: glassTap(0) },
    { say: 'Every glass holds just one drink. That’s a win.', board: <GlassesBoard glasses={['0000', '1111', '']} /> }
  ]
};

/* ---------- Split the Bill ---------- */

const ORDER = [['Samosa', 40], ['Lime soda', 60], ['Fries', 100]];

function BillBoard({ sides }) {
  const sum = (person) => ORDER.reduce((total, [, price], i) => total + (sides[i] === person ? price : 0), 0);
  return (
    <span className="receipt receipt--lesson">
      {ORDER.map(([name, price], i) => (
        <span key={name} className="bill__item" data-side={sides[i]}><span>{name}</span><span>₹{price}</span></span>
      ))}
      <span className="lesson__sums"><b data-side="1">You ₹{sum(1)}</b><b data-side="2">Friend ₹{sum(2)}</b></span>
    </span>
  );
}

const billTap = (row) => [0, row, 1, 1];
const splitBill = {
  grid: [1, 4],
  steps: [
    { say: 'Share the bill so you both pay the same. Tap the samosa to take it yourself.', board: <BillBoard sides={[0, 0, 0]} />, tap: billTap(0) },
    { say: 'It slid to your side. Take the lime soda too.', board: <BillBoard sides={[1, 0, 0]} />, tap: billTap(1) },
    { say: 'You’re paying ₹100. Now tap the fries.', board: <BillBoard sides={[1, 1, 0]} />, tap: billTap(2) },
    { say: 'Too much for you. Tap again to give them to your friend.', board: <BillBoard sides={[1, 1, 1]} />, tap: billTap(2) },
    { say: 'Everything is shared, and you both pay ₹100. That’s a win.', board: <BillBoard sides={[1, 1, 2]} /> }
  ]
};

/* ---------- Cables ---------- */

function CablesBoard({ middle, lamp }) {
  const reach = 1 + (middle === 90 ? 1 : 0) + (middle === 90 && lamp === 90 ? 1 : 0);
  return (
    <span className="cables cables--lesson">
      <span className="cable is-lit">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <path className="cable__wire" d="M50 50H102" />
          <rect className="cable__source" x="24" y="24" width="52" height="52" rx="12" />
          <path className="cable__bolt" d="M54 30L38 54H49L46 70L62 46H51Z" />
        </svg>
      </span>
      <span className={`cable ${reach > 1 ? 'is-lit' : ''}`}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <g className="cable__turning" style={{ transform: `rotate(${middle}deg)` }}><path className="cable__wire" d="M50 -2V102" /></g>
        </svg>
      </span>
      <span className={`cable ${reach > 2 ? 'is-lit' : ''}`}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <g className="cable__turning" style={{ transform: `rotate(${lamp}deg)` }}><path className="cable__wire" d="M50 50V102" /></g>
          <circle className="cable__glow" cx="50" cy="50" r="40" />
          <circle className="cable__lamp" cx="50" cy="50" r="21" />
        </svg>
      </span>
    </span>
  );
}

const cables = {
  grid: [3, 1],
  steps: [
    { say: 'Bring power to every lamp. This wire points the wrong way: tap it to turn it.', board: <CablesBoard middle={0} lamp={0} />, tap: [1, 0, 1, 1] },
    { say: 'It lit up, so it’s joined to the power. Now turn the lamp to meet it.', board: <CablesBoard middle={90} lamp={0} />, tap: [2, 0, 1, 1] },
    { say: 'The lamp is on, and no wire ends in mid-air. That’s a win.', board: <CablesBoard middle={90} lamp={90} /> }
  ]
};

/* ---------- Sudoku ---------- */

const ANSWER = '123456456123231564564231312645645312';
const ROW = [0, 1, 2, 3, 4, 5];
const COLUMN = [5, 11, 17, 23, 29, 35];
const BOX = [24, 25, 26, 30, 31, 32];

function SudokuLessonBoard({ shown, gap, unit = [], solved = false }) {
  return (
    <span className="lesson__sudoku">
      <span className="board" style={{ '--n': 6, gridTemplate: 'repeat(6, minmax(0, 1fr)) / repeat(6, minmax(0, 1fr))' }}>
        {[...ANSWER].map((value, cell) => {
          const visible = shown.includes(cell) && cell !== gap;
          const edge = `${cell % 6 === 5 ? 'end' : cell % 6 === 2 ? 'right' : ''} ${cell > 29 ? 'last' : cell % 12 > 5 ? 'bottom' : ''}`.trim();
          return (
            <span
              // eslint-disable-next-line react/no-array-index-key
              key={cell}
              className={`cell ${solved ? 'is-solved' : 'is-given'} ${cell === gap ? 'is-selected' : unit.includes(cell) ? 'is-match' : ''}`}
              data-edge={edge || undefined}
              data-digit={value}
            >
              {visible ? value : ''}
            </span>
          );
        })}
      </span>
      <span className="lesson__keys">
        {[1, 2, 3, 4, 5, 6].map((value) => <span key={value} className="pad__key" data-digit={value}>{value}</span>)}
      </span>
    </span>
  );
}

const keyTap = (value) => [value - 1, 6.35, 1, 1];
const sudoku = (n) => ({
  grid: [6, 7.35],
  steps: [
    { say: `Every row has each number once. This row is missing one: tap it below.${n === 9 ? ' (Practice uses 1 to 6. The real one uses 1 to 9.)' : ''}`, board: <SudokuLessonBoard shown={ROW} gap={2} unit={ROW} />, tap: keyTap(3) },
    { say: 'The same goes for every column. Which number is missing here?', board: <SudokuLessonBoard shown={[...ROW, ...COLUMN]} gap={23} unit={COLUMN} />, tap: keyTap(1) },
    { say: 'And for every box with thick edges. Fill the gap.', board: <SudokuLessonBoard shown={[...ROW, ...COLUMN, ...BOX]} gap={31} unit={BOX} />, tap: keyTap(4) },
    { say: 'Fill the whole grid like that, with nothing repeated, and you win.', board: <SudokuLessonBoard shown={[...ANSWER].map((_, i) => i)} solved /> }
  ]
});

const LESSONS = {
  trail,
  'double-up': doubleUp,
  quilt,
  'chai-sort': chaiSort,
  'split-the-bill': splitBill,
  cables,
  classic: sudoku(9),
  mini: sudoku(6)
};

export const lessonFor = (gameId) => LESSONS[gameId];
