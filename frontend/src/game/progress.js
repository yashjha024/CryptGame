const TOTAL_LEVELS = 15;

/** Reads CipherQuest progress for display. Never writes, and tolerates bad data. */
export function readProgress() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem('cipherGameProgress'));
  } catch (e) {
    // Missing, blocked or corrupt storage reads as a new player.
  }
  const highest = Number(saved?.highestLevel);
  const highestLevel = Number.isInteger(highest) && highest > 0 ? highest : 1;
  return {
    cleared: new Set(Object.keys(saved?.scores || {}).map(Number)),
    unlocked: Math.min(highestLevel, TOTAL_LEVELS),
    finished: highestLevel > TOTAL_LEVELS
  };
}
