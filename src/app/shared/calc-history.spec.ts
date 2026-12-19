import { MAX_HISTORY, bestIndex, parseHistory, pushHistory, removeHistory } from './calc-history';
import { usage1D } from '../inventory/inventory.store';

const entry = (id: string, units = 3) => ({
  id,
  at: Date.now(),
  label: id,
  metrics: { units, material: 3000, utilization: 90, waste: 300, cost: 0, cuts: 9, patterns: 2, missing: 0 },
  inputs: {},
  result: '{}',
});

describe('historia obliczeń', () => {
  it('nowe na początku, maks. MAX_HISTORY', () => {
    let json: string | null = null;
    for (let i = 0; i < MAX_HISTORY + 3; i++) json = pushHistory(json, entry(`e${i}`));
    const list = parseHistory(json);
    expect(list).toHaveLength(MAX_HISTORY);
    expect(list[0].id).toBe(`e${MAX_HISTORY + 2}`);
  });

  it('usuwa po id i znosi śmieci', () => {
    const json = pushHistory(pushHistory(null, entry('a')), entry('b'));
    expect(parseHistory(removeHistory(json, 'a')).map((e) => e.id)).toEqual(['b']);
    expect(parseHistory('nie json')).toEqual([]);
    expect(parseHistory('[{"x":1}]')).toEqual([]);
  });

  it('bestIndex wskazuje najlepszy wariant albo null przy remisie', () => {
    expect(bestIndex([5, 3, 4], 'min')).toBe(1);
    expect(bestIndex([80, 95, 90], 'max')).toBe(1);
    expect(bestIndex([2, 2], 'min')).toBeNull();
  });
});

describe('zużycie resztek 1D', () => {
  it('pręty o długości resztki przypisuje najpierw resztkom, do ich ilości', () => {
    const inv = [
      { id: 1, kind: '1D' as const, name: null, length: 1200, width: null, thickness: null, material: null, quantity: 2, note: null, sourceProject: null },
      { id: 2, kind: '1D' as const, name: null, length: 800, width: null, thickness: null, material: null, quantity: 5, note: null, sourceProject: null },
    ];
    const bars = new Map([
      [1200, 3],
      [6000, 2],
    ]);
    expect(usage1D(inv, bars)).toEqual([{ id: 1, quantity: 2 }]);
  });
});
