import { dailyChaiSort, DRINKS, isFinished, isSorted, isStuck, lastGoodPours, loadChaiSort, playPours, pour, pourSize, solve, topOf, usefulPours } from '../chaiSort';
import { answerFor, dailyBill, isBillSplit, loadBill, totals } from '../splitBill';
import { dailyCables, isWired, loadCables, nextTile, poweredBy, turned, wiresAfter } from '../cables';
import { writeGame } from '../daily';

const DATES = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
const allDifferent = (make) => expect(new Set(DATES.map((date) => JSON.stringify(make(date)))).size).toBe(DATES.length);
const DAY = '2027-01-01';

beforeEach(() => localStorage.clear());

describe('Chai Sort', () => {
  test('every puzzle has four layers of each drink, and following the hints sorts them', () => {
    for (const date of DATES) {
      const { start } = dailyChaiSort(date);
      DRINKS.forEach((_, drink) => expect(start.flat().filter((layer) => layer === drink)).toHaveLength(4));
      expect(start.some(isFinished)).toBe(false);
      // A hint is worked out afresh each time, so check it always gets nearer.
      let glasses = start;
      let left = solve(glasses).length;
      while (!isSorted(glasses)) {
        glasses = pour(glasses, solve(glasses)[0]);
        left -= 1;
        expect(solve(glasses)).toHaveLength(left);
      }
    }
  });

  test('pours only onto the same drink or into an empty glass, all matching layers at once', () => {
    const glasses = [[0, 1, 1], [2, 1], [1, 1, 1, 1], [], [0, 2]];
    expect(pourSize(glasses, 0, 1)).toBe(2);
    expect(pour(glasses, [0, 1])).toEqual([[0], [2, 1, 1, 1], [1, 1, 1, 1], [], [0, 2]]);
    expect(pourSize(glasses, 1, 0)).toBe(1);
    expect([pourSize(glasses, 0, 2), pourSize(glasses, 0, 4), pourSize(glasses, 3, 0), pourSize(glasses, 0, 0)]).toEqual([0, 0, 0, 0]);
    // Only the layers that fit go across.
    expect(pour([[0, 1, 1, 1], [2, 2, 1]], [0, 1])).toEqual([[0, 1, 1], [2, 2, 1, 1]]);
  });

  test('from a dead end, going back reaches the last point that works', () => {
    let checked = 0;
    for (const date of DATES) {
      const { start } = dailyChaiSort(date);
      const pours = [];
      let glasses = start;
      for (let i = 0; i < 40 && usefulPours(glasses).length && solve(glasses); i++) {
        const options = usefulPours(glasses);
        const before = glasses;
        const move = options.find((one) => !solve(pour(before, one))) || options[(i * 7) % options.length];
        pours.push(move);
        glasses = pour(glasses, move);
      }
      if (isSorted(glasses) || solve(glasses)) continue;
      checked += 1;
      const good = lastGoodPours(start, pours);
      expect(solve(playPours(start, good))).not.toBeNull();
      expect(solve(playPours(start, pours.slice(0, good.length + 1)))).toBeNull();
    }
    expect(checked).toBeGreaterThan(0);
    expect(isStuck([[0, 1, 0, 1], [1, 0, 1, 0]])).toBe(true);
  });

  test('is different every day, and fixed for a known date', () => {
    allDifferent((date) => dailyChaiSort(date).start);
    expect(dailyChaiSort(DAY).start.map((glass) => glass.join('')).join(' ')).toMatchInlineSnapshot(`"0442 1301 0423 1024 3123  "`);
  });

  test('saved pours that break the rules are dropped', () => {
    const { start } = dailyChaiSort(DAY);
    writeGame('chai-sort', DAY, { pours: [usefulPours(start)[0]] });
    expect(loadChaiSort(DAY).state.pours).toHaveLength(1);
    for (const pours of [[[5, 0]], [[0, 99]], ['x'], null, [null]]) {
      writeGame('chai-sort', DAY, { pours });
      expect(loadChaiSort(DAY)).toMatchObject({ state: { pours: [] }, solved: false });
    }
    expect(topOf([])).toBeUndefined();
  });
});

describe('Split the Bill', () => {
  test('exactly one split is fair, not counting its mirror image', () => {
    for (const date of DATES) {
      const { items, solution } = dailyBill(date);
      expect(new Set(items.map(({ name }) => name)).size).toBe(8);
      expect(items.every(({ price }) => price > 0 && price % 5 === 0)).toBe(true);
      expect(isBillSplit(items, solution)).toBe(true);
      // Every way of sharing eight items, both ways round.
      let fair = 0;
      for (let mask = 0; mask < 256; mask++) {
        const sums = [0, 0];
        items.forEach(({ price }, i) => { sums[(mask >> i) & 1] += price; });
        if (sums[0] === sums[1]) fair += 1;
      }
      expect(fair).toBe(2);
    }
  });

  test('needs everything shared, and accepts either way round', () => {
    const { items, solution } = dailyBill(DAY);
    expect(isBillSplit(items, items.map(() => 0))).toBe(false);
    const mirror = solution.map((side) => 3 - side);
    expect(isBillSplit(items, mirror)).toBe(true);
    expect(answerFor({ solution }, mirror.map((side, i) => (i < 3 ? side : 0)))).toEqual(mirror);
    expect(totals(items, solution)[1]).toBe(totals(items, solution)[2]);
  });

  test('is different every day, and fixed for a known date', () => {
    allDifferent((date) => dailyBill(date).items);
    expect(dailyBill(DAY).items.map(({ name, price }) => `${name} ${price}`).join(', ')).toMatchInlineSnapshot(`"Samosa 35, Garlic bread 85, Cold coffee 100, Veg sandwich 115, Fruit bowl 90, Nachos 120, Masala chai 40, Paneer roll 125"`);
  });

  test('damaged saves start again', () => {
    for (const sides of [[1, 2], [1, 2, 3, 0, 0, 0, 0, 0], 'x', null]) {
      writeGame('split-the-bill', DAY, { sides });
      expect(loadBill(DAY)).toMatchObject({ state: { sides: Array(8).fill(0) }, solved: false });
    }
  });
});

/** Tries every turn of every tile, giving up on a row only when its wires can't meet. */
function countWirings(start) {
  const wires = [];
  let found = 0;
  const walk = () => {
    const cell = wires.length;
    if (cell === 25) { if (isWired(wires)) found += 1; return; }
    for (const tile of new Set([0, 1, 2, 3].map((turns) => turned(start[cell], turns)))) {
      const up = cell > 4 ? wires[cell - 5] : 0;
      const left = cell % 5 ? wires[cell - 1] : 0;
      if (!!(tile & 1) !== !!(up & 4) || !!(tile & 8) !== !!(left & 2)) continue;
      wires.push(tile);
      walk();
      wires.pop();
    }
  };
  walk();
  return found;
}

describe('Cables', () => {
  test('exactly one arrangement works, and it starts well tangled', () => {
    for (const date of DATES) {
      const { start, solution } = dailyCables(date);
      expect(isWired(solution)).toBe(true);
      expect(isWired(start)).toBe(false);
      expect(countWirings(start)).toBe(1);
      expect(start.every((tile, cell) => [0, 1, 2, 3].some((turns) => turned(tile, turns) === solution[cell]))).toBe(true);
    }
  });

  test('hints alone finish it', () => {
    for (const date of DATES) {
      const puzzle = dailyCables(date);
      const wires = [...puzzle.start];
      for (let i = 0; i < 25 && !isWired(wires); i++) {
        const cell = nextTile(puzzle, wires);
        wires[cell] = puzzle.solution[cell];
      }
      expect(isWired(wires)).toBe(true);
      expect(poweredBy(wires).size).toBe(25);
    }
  });

  test('is different every day, and fixed for a known date', () => {
    allDifferent((date) => dailyCables(date).start);
    expect(dailyCables(DAY).start.join(' ')).toMatchInlineSnapshot(`"8 6 5 5 12 5 10 1 3 5 10 12 6 11 12 3 3 5 3 3 1 11 12 4 3"`);
  });

  test('damaged saves start again, and only tiles that are right stay pinned', () => {
    const { start, solution } = dailyCables(DAY);
    for (const turns of [[1], Array(25).fill(-1), 'x', null]) {
      writeGame('cables', DAY, { turns, pinned: [] });
      expect(loadCables(DAY)).toMatchObject({ state: { turns: Array(25).fill(0), pinned: [] }, solved: false });
    }
    const right = start.findIndex((tile, cell) => tile === solution[cell]);
    const wrong = start.findIndex((tile, cell) => tile !== solution[cell]);
    writeGame('cables', DAY, { turns: Array(25).fill(0), pinned: [right, wrong, 99, 'x'] });
    expect(loadCables(DAY).state.pinned).toEqual([right]);
    expect(wiresAfter(start, Array(25).fill(4))).toEqual(start);
  });
});
