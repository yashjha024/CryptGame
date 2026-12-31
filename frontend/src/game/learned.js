/** Which games this browser's player already knows, so each lesson opens itself only once. */
import { readLatest } from './daily';

const KEY = 'cryptic-learned';

// Both Sudokus are one game to learn.
const lessonOf = (info) => (info.id === 'classic' || info.id === 'mini' ? 'sudoku' : info.id);
const SAVES = { sudoku: ['sudoku-classic', 'sudoku-mini'] };

function readLearned() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch (e) {
    return [];
  }
}

/** New to a game: no lesson finished or skipped, and never really played it here. */
export function isNewTo(info) {
  const lesson = lessonOf(info);
  if (readLearned().includes(lesson)) return false;
  const played = (SAVES[lesson] || [info.saveName]).some((name) => readLatest(name)?.seconds > 0);
  return !played;
}

export function markLearned(info) {
  const lesson = lessonOf(info);
  const learned = readLearned();
  if (learned.includes(lesson)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...learned, lesson]));
  } catch (e) {
    // Storage is blocked: the lesson simply shows again next time.
  }
}
