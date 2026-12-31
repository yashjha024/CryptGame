import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';

const MOTION_KEY = 'cryptic-motion';
const listeners = new Set();
let choice; // 'on', 'off' or null while the player hasn't chosen

function motionChoice() {
  if (choice === undefined) {
    try {
      const saved = localStorage.getItem(MOTION_KEY);
      choice = saved === 'on' || saved === 'off' ? saved : null;
    } catch (e) {
      choice = null;
    }
  }
  return choice;
}

const deviceAsksForStill = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

/** Whether to stay still: the player's own choice, or else what the device asks for. */
export const prefersStill = () => (motionChoice() ? motionChoice() === 'off' : deviceAsksForStill());

// The stylesheet reads this to switch its own animations off.
const applyMotion = () => {
  document.documentElement.dataset.motion = prefersStill() ? 'off' : 'on';
};
applyMotion();

export function setMotion(on) {
  choice = on ? 'on' : 'off';
  try {
    localStorage.setItem(MOTION_KEY, choice);
  } catch (e) {
    // Ignore: it still applies for this visit.
  }
  applyMotion();
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** 'on', 'off', or 'off-by-device' when only the device has asked for stillness. */
export const useMotion = () =>
  useSyncExternalStore(subscribe, () => (!prefersStill() ? 'on' : motionChoice() ? 'off' : 'off-by-device'));

/** Whether to put the keyboard on the board straight away. On a touch screen that only draws a frame round it. */
export const usesKeyboard = () => !window.matchMedia?.('(pointer: coarse)')?.matches;

const play = (element, frames, options) => {
  if (element?.animate && !prefersStill()) element.animate(frames, options);
};

/** A small sideways shake: that move isn't allowed. */
export const nudge = (element) =>
  play(element, [0, 5, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 220, easing: 'ease-out' });

/** A quick pop as something lands. */
export const pop = (element) =>
  play(element, [{ transform: 'scale(0.6)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 190, easing: 'ease-out' });

/** A short glow in the game's colour. */
export const flash = (element, delay = 0) =>
  play(element, [{ backgroundColor: 'transparent' }, { backgroundColor: 'var(--game-glow)' }, { backgroundColor: 'transparent' }], { duration: 460, delay, easing: 'ease-out' });

/** A tiny buzz where the device has one. */
export const buzz = () => {
  // Browsers refuse, and log an error, before the first real tap.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate?.(12);
  } catch (e) {
    // Blocked by the browser: it is only a flourish.
  }
};

/**
 * Moves a drawn line smoothly towards the real one. The line is a list of
 * squares and a length along it, which can stop part-way between two. `draw`
 * writes straight to the picture, so gliding never re-renders the page.
 */
export function useGlide(draw) {
  const drawRef = useRef(draw);
  drawRef.current = draw;

  const glide = useMemo(() => {
    let shown = null; // { cells, length }: what is on screen
    let goal = null;
    let frame = 0;
    let before = 0;

    const step = (now) => {
      const seconds = Math.min(0.05, before ? (now - before) / 1000 : 1 / 60);
      before = now;
      let shared = 0;
      while (shared < shown.cells.length && shown.cells[shared] === goal.cells[shared]) shared += 1;
      // Pull back to where the two lines part before going the new way.
      const turning = shown.length > shared - 1 && shared < shown.cells.length;
      const target = turning ? shared - 1 : goal.length;
      const gap = target - shown.length;
      // Always brisk, and faster the further behind it is.
      const move = Math.max(16, Math.abs(gap) * 22) * seconds;
      const arrived = Math.abs(gap) <= move;
      shown = {
        cells: turning && !arrived ? shown.cells : goal.cells,
        length: arrived ? target : shown.length + Math.sign(gap) * move
      };
      drawRef.current(shown.cells, shown.length);
      if (arrived && !turning) {
        frame = 0;
        before = 0;
      } else frame = requestAnimationFrame(step);
    };

    return {
      to(cells, length = cells.length - 1) {
        goal = { cells, length };
        if (!shown || prefersStill() || document.hidden) {
          cancelAnimationFrame(frame);
          frame = 0;
          shown = goal;
          drawRef.current(cells, length);
        } else if (!frame) frame = requestAnimationFrame(step);
      },
      stop() {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
  }, []);

  useEffect(() => glide.stop, [glide]);
  return glide;
}
