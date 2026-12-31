import { countNumbers, loadDoubleUp, play } from './doubleUp';
import { coveredCount, loadQuilt } from './quilt';
import { loadSudoku } from './sudoku';
import { loadTrail } from './trail';

const squares = (count) => `${count} ${count === 1 ? 'square' : 'squares'} to go.`;
const emptyIn = ({ state }) => squares(state.values.filter((value) => !value).length);

/** Every daily puzzle, in homepage order. `left` says how much remains of a started one. */
export const DAILY_GAMES = [
  {
    id: 'classic',
    saveName: 'sudoku-classic',
    name: 'Sudoku',
    path: '/sudoku',
    note: 'The full nine by nine.',
    load: (date) => loadSudoku('classic', date),
    left: emptyIn
  },
  {
    id: 'trail',
    saveName: 'trail',
    name: 'Trail',
    path: '/trail',
    note: 'One line through every square.',
    load: loadTrail,
    left: ({ state }) => squares(36 - state.path.length)
  },
  {
    id: 'quilt',
    saveName: 'quilt',
    name: 'Quilt',
    path: '/quilt',
    note: 'Cover the grid with rectangles.',
    load: loadQuilt,
    left: ({ state }) => squares(36 - coveredCount(state.pieces))
  },
  {
    id: 'double-up',
    saveName: 'double-up',
    name: 'Double Up',
    path: '/double-up',
    note: 'Join matching numbers into one.',
    load: loadDoubleUp,
    left: ({ start, state }) => `${countNumbers(play(start, state.moves))} numbers left.`
  },
  {
    id: 'mini',
    saveName: 'sudoku-mini',
    name: 'Sudoku Mini',
    path: '/sudoku/mini',
    note: 'Six by six, for a short break.',
    load: (date) => loadSudoku('mini', date),
    left: emptyIn
  }
];

/** Address of a game's extra puzzles, open once the day's own is solved. */
export const morePath = (info) => `${info.path}/more`;

export const dailyGame = (id) => DAILY_GAMES.find((game) => game.id === id);
