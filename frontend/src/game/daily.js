/** Shared by every daily puzzle: dates, saved games, the streak and results. */

const STREAK_KEY = 'cryptic-streak';
const saveKey = (game) => `cryptic-daily:${game}`;

/*
 * A puzzle's id is its date, or '2026-12-25#2' for the second extra puzzle that
 * day. Extras are the same for everyone too, but don't count for the streak.
 */
export const extraId = (day, extra) => `${day}#${extra}`;
export function splitId(id) {
  const [day, extra] = id.split('#');
  return { day, extra: Number(extra) || 0 };
}
// Extras are saved apart, so playing one never replaces the day's own result.
const saveKeyFor = (game, id) => saveKey(splitId(id).extra ? `${game}-extra` : game);

/** The player's own calendar date, as '2026-12-25'. */
export function dateKey(when = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;
}

const parse = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  // Midday, so a clock change can never move it to another day.
  return new Date(year, month - 1, day, 12);
};

export function dayBefore(date) {
  const day = parse(date);
  day.setDate(day.getDate() - 1);
  return dateKey(day);
}

export const weekday = (date) => parse(date).toLocaleDateString('en-GB', { weekday: 'long' });
export const longDate = (date) => parse(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

export function formatTime(seconds) {
  const pad = (number) => String(number).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`;
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch (e) {
    // Missing, blocked or corrupt storage reads as nothing saved.
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    // Storage is full or blocked: the game still works for this visit.
  }
}

/** The saved game for a puzzle, or null. Only the latest daily and extra are kept for each game. */
export function readGame(game, date) {
  const saved = read(saveKeyFor(game, date));
  return saved && saved.date === date ? saved : null;
}

export const writeGame = (game, date, state) => write(saveKeyFor(game, date), { ...state, date });

/** The last saved daily game of this kind, whatever its date. */
export const readLatest = (game) => read(saveKey(game));

/** Which extra puzzle to open: the one left unfinished, or the next new one. */
export function extraToPlay(game, day) {
  const saved = read(saveKey(`${game}-extra`));
  const last = typeof saved?.date === 'string' ? splitId(saved.date) : null;
  if (!last || last.day !== day || last.extra < 1) return 1;
  return saved.solved ? last.extra + 1 : last.extra;
}

/**
 * Today's game, picking up a saved one. `clean` returns the saved state, or
 * null when it doesn't fit the puzzle; damaged data starts a new game.
 */
export function loadSaved(game, date, { initial, clean, isSolved, started }) {
  const saved = readGame(game, date);
  let state = null;
  try {
    state = saved && clean(saved);
  } catch (e) {
    // The saved data has the wrong shape.
  }
  const count = (value) => (state && Number.isInteger(value) && value >= 0 ? value : 0);
  const current = state || initial;
  return {
    state: current,
    hints: count(saved?.hints),
    seconds: count(saved?.seconds),
    hintedAt: state && Number.isInteger(saved.hintedAt) && saved.hintedAt >= 0 && saved.hintedAt <= count(saved.seconds) ? saved.hintedAt : null,
    solved: isSolved(current),
    started: started(current)
  };
}

function readStreak() {
  const saved = read(STREAK_KEY);
  const valid = saved && /^\d{4}-\d\d-\d\d$/.test(saved.last) && Number.isInteger(saved.days) && saved.days > 0;
  return valid ? { last: saved.last, days: saved.days } : null;
}

/** Days in a row with a finished puzzle. A streak lasts until the end of the next day. */
export function currentStreak(today) {
  const streak = readStreak();
  if (!streak || (streak.last !== today && streak.last !== dayBefore(today))) return { days: 0, playedToday: false };
  return { days: streak.days, playedToday: streak.last === today };
}

/** Counts a finished puzzle once per date. */
export function recordFinish(date) {
  const streak = readStreak();
  if (streak && streak.last >= date) return;
  write(STREAK_KEY, { last: date, days: streak && streak.last === dayBefore(date) ? streak.days + 1 : 1 });
}

export const hintsText = (hints) => (hints === 0 ? 'no hints' : hints === 1 ? '1 hint' : `${hints} hints`);

export function resultText({ name, date, seconds, hints, url }) {
  return `Cryptic ${name}, ${longDate(date)}\nSolved in ${formatTime(seconds)} with ${hintsText(hints)}\n${url}`;
}
