import { loadCables, poweredBy, SIZE as CABLE_SIZE, wiresAfter } from './cables';
import { isFinished, loadChaiSort, playPours } from './chaiSort';
import { readGame } from './daily';
import { countNumbers, loadDoubleUp, play } from './doubleUp';
import { coveredCount, loadQuilt } from './quilt';
import { loadBill } from './splitBill';
import { loadSudoku } from './sudoku';
import { loadTrail } from './trail';

const squares = (count) => `${count} ${count === 1 ? 'square' : 'squares'} to go`;
const emptyIn = ({ state }) => squares(state.values.filter((value) => !value).length);

/**
 * Every daily puzzle, in homepage order. `left` says how far a
 * started one has got, for the homepage; `progress` says it beside the clock.
 */
export const DAILY_GAMES = [
  {
    id: 'trail',
    saveName: 'trail',
    name: 'Trail',
    path: '/trail',
    note: 'One line, every square',
    load: loadTrail,
    progress: ({ state }) => `${state.path.length} of 36 squares filled`,
    left: ({ state }) => squares(36 - state.path.length)
  },
  {
    id: 'double-up',
    saveName: 'double-up',
    name: 'Double Up',
    path: '/double-up',
    note: 'Join matching numbers',
    load: loadDoubleUp,
    progress: ({ start, state }) => `${countNumbers(play(start, state.moves))} numbers left`,
    left: ({ start, state }) => `${countNumbers(play(start, state.moves))} numbers left`
  },
  {
    id: 'quilt',
    saveName: 'quilt',
    name: 'Quilt',
    path: '/quilt',
    note: 'Fit the patches',
    load: loadQuilt,
    progress: ({ state }) => `${coveredCount(state.pieces)} of 36 squares covered`,
    left: ({ state }) => squares(36 - coveredCount(state.pieces))
  },
  {
    id: 'chai-sort',
    saveName: 'chai-sort',
    name: 'Chai Sort',
    path: '/chai-sort',
    note: 'One drink per glass',
    load: loadChaiSort,
    progress: ({ start, state }) => `${playPours(start, state.pours).filter(isFinished).length} of 5 glasses sorted`,
    left: ({ start, state }) => {
      const done = playPours(start, state.pours).filter(isFinished).length;
      return `${done} of 5 sorted`;
    }
  },
  {
    id: 'split-the-bill',
    saveName: 'split-the-bill',
    name: 'Split the Bill',
    path: '/split-the-bill',
    note: 'Pay exactly the same',
    load: loadBill,
    progress: ({ state }) => `${state.sides.filter(Boolean).length} of 8 items shared`,
    left: ({ state }) => {
      const count = state.sides.filter((side) => !side).length;
      return count ? `${count} ${count === 1 ? 'item' : 'items'} to share` : 'Not level yet';
    }
  },
  {
    id: 'cables',
    saveName: 'cables',
    name: 'Cables',
    path: '/cables',
    note: 'Light every lamp',
    load: loadCables,
    progress: ({ start, state }) => `${poweredBy(wiresAfter(start, state.turns)).size} of 25 tiles lit`,
    left: ({ start, state }) => `${poweredBy(wiresAfter(start, state.turns)).size} of ${CABLE_SIZE ** 2} lit`
  },
  {
    id: 'classic',
    saveName: 'sudoku-classic',
    name: 'Sudoku',
    path: '/sudoku',
    note: 'Nine by nine',
    load: (date) => loadSudoku('classic', date),
    progress: emptyIn,
    left: emptyIn
  },
  {
    id: 'mini',
    saveName: 'sudoku-mini',
    name: 'Sudoku Mini',
    path: '/sudoku/mini',
    note: 'Six by six',
    load: (date) => loadSudoku('mini', date),
    progress: emptyIn,
    left: emptyIn
  }
];

/** Address of a game's extra puzzles, open once the day's own is solved. */
export const morePath = (info) => `${info.path}/more`;

export const dailyGame = (id) => DAILY_GAMES.find((game) => game.id === id);

/**
 * How far a game has got on a day, without making the puzzle unless it has been
 * opened: making all eight would hold up the homepage on a slow phone.
 */
export const glance = (info, day) => (readGame(info.saveName, day) ? info.load(day) : { solved: false, started: false });

/** 'new', 'started' or 'solved', for a loaded game. */
export const stateOf = (game) => (game.solved ? 'solved' : game.started ? 'started' : 'new');

/** Today's best game to open: one already started, else the first unsolved. Null when all are done. */
export function nextToPlay(day) {
  const unsolved = DAILY_GAMES.map((info) => ({ info, game: glance(info, day) })).filter(({ game }) => !game.solved);
  return unsolved.find(({ game }) => game.started) || unsolved[0] || null;
}
