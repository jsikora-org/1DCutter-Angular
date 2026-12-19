import { History } from './history';

describe('History', () => {
  it('cofa i ponawia', () => {
    let t = 0;
    const h = new History<number>(100, 700, () => (t += 1000));
    h.record(1); // stan przed zmianą na 2
    h.record(2); // przed zmianą na 3
    expect(h.undo(3)).toBe(2);
    expect(h.undo(2)).toBe(1);
    expect(h.canUndo()).toBe(false);
    expect(h.redo(1)).toBe(2);
    expect(h.canRedo()).toBe(true);
  });

  it('szybkie zmiany łączy w jeden krok', () => {
    let t = 0;
    const h = new History<string>(100, 700, () => t);
    h.record('');
    t = 100;
    h.record('1');
    t = 200;
    h.record('12');
    expect(h.undo('123')).toBe('');
    expect(h.canUndo()).toBe(false);
  });

  it('nowa zmiana czyści ponawianie i trzyma limit', () => {
    let t = 0;
    const h = new History<number>(2, 0, () => (t += 1));
    h.record(1);
    h.record(2);
    h.record(3);
    expect(h.undo(4)).toBe(3);
    expect(h.undo(3)).toBe(2);
    expect(h.undo(2)).toBeNull();
    h.record(9);
    expect(h.canRedo()).toBe(false);
  });
});
