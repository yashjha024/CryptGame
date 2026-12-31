import React, { useEffect, useState } from 'react';
import DoubleUp from './DoubleUp';
import Quilt from './Quilt';
import Sudoku from './Sudoku';
import Trail from './Trail';
import { extraId, extraToPlay } from '../game/daily';
import { dailyGame } from '../game/dailyGames';
import useToday from '../hooks/useToday';

const SCREENS = { classic: Sudoku, mini: Sudoku, trail: Trail, quilt: Quilt, 'double-up': DoubleUp };

/** Opens the day's puzzle or, with `more`, extra ones to play once that is solved. */
export default function Daily({ gameId, more = false, onNavigate }) {
  const info = dailyGame(gameId);
  const today = useToday();
  // A puzzle in progress stays put at midnight; the player chooses when to move on.
  const [day, setDay] = useState(today);
  const [extra, setExtra] = useState(() => extraToPlay(info.saveName, today));
  // The day's own puzzle comes first.
  const [tooSoon] = useState(() => more && !info.load(today).solved);

  useEffect(() => {
    if (tooSoon) onNavigate(info.path, { replace: true });
  }, [tooSoon, info, onNavigate]);
  if (tooSoon) return null;

  const Screen = SCREENS[gameId];
  const id = more ? extraId(day, extra) : day;
  return (
    <Screen
      key={`${gameId}:${id}`}
      info={info}
      date={id}
      isToday={day === today}
      onNavigate={onNavigate}
      onPlayToday={() => (more ? onNavigate(info.path) : setDay(today))}
      onAnother={() => {
        setExtra(extra + 1);
        window.scrollTo(0, 0);
      }}
    />
  );
}
