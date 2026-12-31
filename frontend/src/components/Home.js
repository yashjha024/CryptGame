import React, { useState } from 'react';
import CipherDisk from './CipherDisk';
import Emblem from './Emblems';
import { Link } from './Shell';
import { shiftLetter } from '../game/cipherGuides';
import { currentStreak, formatTime, longDate, weekday } from '../game/daily';
import { DAILY_GAMES, glance, morePath, nextToPlay, stateOf } from '../game/dailyGames';
import { readProgress } from '../game/progress';
import useToday from '../hooks/useToday';

const MESSAGE = ['YOU', 'JUST', 'BROKE', 'A CODE'];
const MESSAGE_SHIFT = 7;

function readThroughDisk(turn) {
  return MESSAGE.map((line) =>
    line.replace(/[A-Z]/g, (letter) => shiftLetter(letter, MESSAGE_SHIFT - turn))
  );
}

function streakText({ days, playedToday }) {
  if (!days) return 'Finish one to start a streak.';
  return playedToday ? `You’re on a ${days}-day streak.` : `Finish one to keep your ${days}-day streak.`;
}

function GameTile({ info, today, onNavigate }) {
  const [game] = useState(() => glance(info, today));
  const state = stateOf(game);
  const status = { solved: `Solved in ${formatTime(game.seconds)}`, started: state === 'started' && info.left(game), new: info.note }[state];
  return (
    <li>
      <Link to={info.path} onNavigate={onNavigate} className={`tile-link tile-link--${state}`}>
        <Emblem game={info.id} solved={game.solved} />
        <span className="tile-link__text">
          <span className="tile-link__name">{info.name}</span> <span className="tile-link__status">{status}</span>
        </span>
      </Link>
    </li>
  );
}

/** The one main button: carry on, start the next, or play an extra once all are done. */
function MainButton({ today, onNavigate }) {
  const [next] = useState(() => nextToPlay(today));
  const [first] = DAILY_GAMES;
  const [to, label] = next
    ? [next.info.path, `${next.game.started ? 'Continue' : 'Play'} ${next.info.name}`]
    : [morePath(first), `Play another ${first.name}`];
  return (
    <Link to={to} onNavigate={onNavigate} className="button button--primary">
      {label}
    </Link>
  );
}

function Today({ onNavigate }) {
  const today = useToday();
  const solved = DAILY_GAMES.filter((info) => glance(info, today).solved).length;
  return (
    <section className="daily" aria-labelledby="daily-title">
      <h1 id="daily-title">{weekday(today)}’s puzzles</h1>
      <p className="daily__facts">
        <span>
          {longDate(today)}. {solved ? `${solved} of ${DAILY_GAMES.length} solved.` : 'New ones at midnight.'}
        </span> <strong>{streakText(currentStreak(today))}</strong>
      </p>
      <MainButton key={`button${today}`} today={today} onNavigate={onNavigate} />
      <ul className="daily__games" key={today}>
        {DAILY_GAMES.map((info) => (
          <GameTile key={info.id} info={info} today={today} onNavigate={onNavigate} />
        ))}
      </ul>
    </section>
  );
}

function SecretCodes({ playLabel, onPlay, onNavigate }) {
  const [turn, setTurn] = useState(0);
  const lines = readThroughDisk(turn);
  const solved = lines.join() === MESSAGE.join();
  let index = 0;

  return (
    <section className="codes" aria-labelledby="hero-title">
      <div className="hero">
      <h2 id="hero-title">Turn the disk until you can read this.</h2>
      <div className={`scramble ${solved ? 'is-solved' : ''}`}>
        <span className="visually-hidden">{lines.join(' ')}</span>
        {lines.map((line, row) => (
          <span className="scramble__line" key={MESSAGE[row]} aria-hidden="true">
            {line.split('').map((letter, column) => (
              // Position is the identity: letters change in place.
              // eslint-disable-next-line react/no-array-index-key
              <span className="scramble__cell" key={column} style={{ '--n': index++ }}>
                {letter}
              </span>
            ))}
          </span>
        ))}
      </div>
      <CipherDisk
        turn={turn}
        onTurn={setTurn}
        valueText={`${((turn % 26) + 26) % 26} places, reads ${lines.join(' ').toLowerCase()}`}
      />
      <div className="hero__next">
        <p role="status">
          {solved
            ? 'You broke it. Every letter had moved 7 places, which is called a Caesar shift. CipherQuest begins with one.'
            : 'Every letter has moved the same number of places. Drag the brass disk, or use the buttons under it.'}
        </p>
        <div className="hero__links">
          <button type="button" className="button button--secondary" onClick={onPlay}>
            {playLabel}
          </button>
          <Link to="/lab" onNavigate={onNavigate} className="button button--text">
            Open Cipher Lab
          </Link>
        </div>
      </div>
      </div>
    </section>
  );
}

function Home({ onPlay, onNavigate }) {
  const [progress] = useState(readProgress);
  const nextLevel = progress.finished ? 1 : progress.unlocked;
  let playLabel = 'Play CipherQuest';
  if (progress.finished) playLabel = 'Play CipherQuest again';
  else if (nextLevel > 1) playLabel = `Continue CipherQuest at level ${nextLevel}`;

  return (
    <main className="home">
      <Today onNavigate={onNavigate} />
      <SecretCodes playLabel={playLabel} onPlay={() => onPlay(nextLevel)} onNavigate={onNavigate} />
    </main>
  );
}

export default Home;
