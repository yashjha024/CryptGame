import { loadCables, poweredBy, SIZE as CABLE_SIZE, wiresAfter } from './cables';
import { isFinished, loadChaiSort, playPours } from './chaiSort';
import { countNumbers, loadDoubleUp, play } from './doubleUp';
import { coveredCount, loadQuilt } from './quilt';
import { loadBill } from './splitBill';
import { loadSudoku } from './sudoku';
import { loadTrail } from './trail';

const squares = (count) => `${count} ${count === 1 ? 'square' : 'squares'} to go`;
const emptyIn = ({ state }) => squares(state.values.filter((value) => !value).length);

/** Every daily puzzle, in homepage order. `left` says how much remains of a started one. */
export const DAILY_GAMES = [
  {
    id: 'trail',
    saveName: 'trail',
    name: 'Trail',
    path: '/trail',
    note: 'One line, every square',
    load: loadTrail,
    left: ({ state }) => squares(36 - state.path.length)
  },
  {
    id: 'double-up',
    saveName: 'double-up',
    name: 'Double Up',
    path: '/double-up',
    note: 'Join matching numbers',
    load: loadDoubleUp,
    left: ({ start, state }) => `${countNumbers(play(start, state.moves))} numbers left`
  },
  {
    id: 'quilt',
    saveName: 'quilt',
    name: 'Quilt',
    path: '/quilt',
    note: 'Fit the patches',
    load: loadQuilt,
    left: ({ state }) => squares(36 - coveredCount(state.pieces))
  },
  {
    id: 'chai-sort',
    saveName: 'chai-sort',
    name: 'Chai Sort',
    path: '/chai-sort',
    note: 'One drink per glass',
    load: loadChaiSort,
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
    left: ({ start, state }) => `${poweredBy(wiresAfter(start, state.turns)).size} of ${CABLE_SIZE ** 2} lit`
  },
  {
    id: 'classic',
    saveName: 'sudoku-classic',
    name: 'Sudoku',
    path: '/sudoku',
    note: 'Nine by nine',
    load: (date) => loadSudoku('classic', date),
    left: emptyIn
  },
  {
    id: 'mini',
    saveName: 'sudoku-mini',
    name: 'Sudoku Mini',
    path: '/sudoku/mini',
    note: 'Six by six',
    load: (date) => loadSudoku('mini', date),
    left: emptyIn
  }
];

/** Address of a game's extra puzzles, open once the day's own is solved. */
export const morePath = (info) => `${info.path}/more`;

export const dailyGame = (id) => DAILY_GAMES.find((game) => game.id === id);

/** 'new', 'started' or 'solved', for a loaded game. */
export const stateOf = (game) => (game.solved ? 'solved' : game.started ? 'started' : 'new');

/** Today's best game to open: one already started, else the first unsolved. Null when all are done. */
export function nextToPlay(day) {
  const unsolved = DAILY_GAMES.map((info) => ({ info, game: info.load(day) })).filter(({ game }) => !game.solved);
  return unsolved.find(({ game }) => game.started) || unsolved[0] || null;
}
