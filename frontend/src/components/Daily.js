import React, { useState } from 'react';
import DoubleUp from './DoubleUp';
import Quilt from './Quilt';
import Sudoku from './Sudoku';
import Trail from './Trail';
import { dailyGame } from '../game/dailyGames';
import useToday from '../hooks/useToday';

const SCREENS = { classic: Sudoku, mini: Sudoku, trail: Trail, quilt: Quilt, 'double-up': DoubleUp };

/** Opens a daily puzzle by id, for today's date. */
export default function Daily({ gameId, onNavigate }) {
  const today = useToday();
  // A puzzle in progress stays put at midnight; the player chooses when to move on.
  const [date, setDate] = useState(today);
  const Screen = SCREENS[gameId];
  return (
    <Screen
      key={`${gameId}:${date}`}
      info={dailyGame(gameId)}
      date={date}
      isToday={date === today}
      onNavigate={onNavigate}
      onPlayToday={() => setDate(today)}
    />
  );
}
