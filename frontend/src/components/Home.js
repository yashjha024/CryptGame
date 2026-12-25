import React, { useState } from 'react';
import CipherDisk from './CipherDisk';
import { Link } from './Shell';
import { loadSudoku } from './Sudoku';
import { SudokuPreview } from './SudokuBoard';
import { PLANNED } from '../game/catalog';
import { guideFor, shiftLetter } from '../game/cipherGuides';
import { currentStreak, formatTime, longDate, weekday } from '../game/daily';
import { generateLevel } from '../game/levels';
import { readProgress } from '../game/progress';
import { SIZES } from '../game/sudoku';
import useToday from '../hooks/useToday';

const MESSAGE = ['YOU', 'JUST', 'BROKE', 'A CODE'];
const MESSAGE_SHIFT = 7;

// Rail-fence order over three rails: top, middle, bottom, middle, top...
const RAIL_PATTERN = [0, 1, 2, 1];
const LEVELS = Array.from({ length: 15 }, (_, index) => ({
  number: index + 1,
  rail: RAIL_PATTERN[index % 4],
  name: guideFor(generateLevel(index + 1).cipher).name
}));
const along = (index) => ((index + 0.5) / LEVELS.length) * 100;
const across = (rail) => 18 + rail * 32;
const PATH_WIDE = LEVELS.map((l, i) => `${along(i)},${across(l.rail)}`).join(' ');
const PATH_TALL = LEVELS.map((l, i) => `${across(l.rail)},${along(i)}`).join(' ');

function readThroughDisk(turn) {
  return MESSAGE.map((line) =>
    line.replace(/[A-Z]/g, (letter) => shiftLetter(letter, MESSAGE_SHIFT - turn))
  );
}

function streakText({ days, playedToday }) {
  if (!days) return 'Finish one today to start a streak.';
  const length = days === 1 ? 'a 1-day streak' : `a ${days}-day streak`;
  return playedToday ? `You’re on ${length}.` : `You’re on ${length}. Finish one today to keep it.`;
}

function DailyCard({ sizeId, today, note, onNavigate }) {
  const size = SIZES[sizeId];
  const [game] = useState(() => loadSudoku(sizeId, today));
  const action = game.solved ? 'See your result' : game.started ? 'Continue' : 'Play';
  return (
    <article className={`daily__game daily__game--${sizeId}`}>
      <Link to={size.path} onNavigate={onNavigate} className="daily__board" tabIndex={-1} aria-hidden="true">
        <SudokuPreview sizeId={sizeId} givens={game.givens} values={game.values} solved={game.solved} />
      </Link>
      <h2>{size.name}</h2>
      <p>
        {game.solved && `Solved in ${formatTime(game.seconds)}.`}
        {!game.solved && (game.started ? `${game.values.filter((value) => !value).length} squares to go.` : note)}
      </p>
      <Link
        to={size.path}
        onNavigate={onNavigate}
        className={`button button--${game.solved ? 'secondary' : 'primary'}`}
        aria-label={`${action}: ${size.name}`}
      >
        {action}
      </Link>
    </article>
  );
}

function Daily({ onNavigate }) {
  const today = useToday();
  return (
    <section className="daily" aria-labelledby="daily-title">
      <div className="daily__intro">
        <h1 id="daily-title">{weekday(today)}’s puzzles</h1>
        <p>{longDate(today)}. Free to play, with no account. Everyone gets the same ones, and new ones arrive at midnight.</p>
        <p className="daily__streak">{streakText(currentStreak(today))}</p>
      </div>
      <DailyCard key={`classic${today}`} sizeId="classic" today={today} note="The full nine by nine." onNavigate={onNavigate} />
      <DailyCard key={`mini${today}`} sizeId="mini" today={today} note="Six by six, for a short break." onNavigate={onNavigate} />
    </section>
  );
}

function CodeTeaser({ playLabel, onPlay }) {
  const [turn, setTurn] = useState(0);
  const lines = readThroughDisk(turn);
  const solved = lines.join() === MESSAGE.join();
  let index = 0;

  return (
    <section className="hero" aria-labelledby="hero-title">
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
        <button type="button" className="button button--primary" onClick={onPlay}>
          {playLabel}
        </button>
      </div>
    </section>
  );
}

function LevelPath({ progress, nextLevel, onPlayLevel }) {
  return (
    <div className="path">
      <svg className="path__line path__line--wide" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={PATH_WIDE} />
      </svg>
      <svg className="path__line path__line--tall" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={PATH_TALL} />
      </svg>
      <ol>
        {LEVELS.map(({ number, rail, name }, index) => {
          const locked = number > progress.unlocked;
          const cleared = progress.cleared.has(number);
          const isNext = number === nextLevel;
          const state = locked ? 'locked' : cleared ? 'cleared' : 'open';
          return (
            <li key={number} data-rail={rail} style={{ '--along': `${along(index)}%`, '--across': `${across(rail)}%` }}>
              <button
                type="button"
                className={`stop stop--${state} ${isNext ? 'is-next' : ''}`}
                disabled={locked}
                onClick={() => onPlayLevel(number)}
                aria-label={`Level ${number}, ${name}, ${state}`}
              >
                {number}
              </button>
              <span className="path__name" aria-hidden="true">
                {name}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Home({ onPlay, onNavigate }) {
  const [progress] = useState(readProgress);
  const nextLevel = progress.finished ? 1 : progress.unlocked;
  const started = progress.finished || nextLevel > 1;
  let playLabel = 'Play CipherQuest';
  if (progress.finished) playLabel = 'Play CipherQuest again';
  else if (started) playLabel = `Continue at level ${nextLevel}`;
  const play = () => onPlay(nextLevel);

  return (
    <main className="home">
      <Daily onNavigate={onNavigate} />

      <CodeTeaser playLabel={playLabel} onPlay={play} />

      <section id="cipherquest" className="quest" aria-labelledby="quest-title">
        <div className="quest__intro">
          <h2 id="quest-title">CipherQuest</h2>
          <p>
            Fifteen levels of secret codes. You always get the key. The first few need no experience, and the later
            ones are a real challenge.
          </p>
        </div>
        <LevelPath progress={progress} nextLevel={nextLevel} onPlayLevel={onPlay} />
      </section>

      <div className="home__lower">
        <section className="lab-intro" aria-labelledby="lab-intro-title">
          <h2 id="lab-intro-title">Cipher Lab</h2>
          <p>Scramble a message of your own, or decode one a friend has sent you.</p>
          <Link to="/lab" onNavigate={onNavigate} className="button button--secondary">
            Open Cipher Lab
          </Link>
        </section>

        <section className="upcoming" aria-labelledby="upcoming-title">
          <h2 id="upcoming-title">Planned next</h2>
          <p>You can’t play these yet.</p>
          <dl>
            {PLANNED.map((game) => (
              <div key={game.title}>
                <dt>{game.title}</dt>
                <dd>{game.description}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </main>
  );
}

export default Home;
