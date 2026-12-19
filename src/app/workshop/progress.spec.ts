import { parseProgress, setDone, toggle } from './progress';

describe('postęp warsztatowy', () => {
  it('parsuje i znosi śmieci', () => {
    expect(parseProgress(null)).toEqual({ done: [] });
    expect(parseProgress('{"done":["a",1,"b"],"sheet":2,"cut":3}')).toEqual({ done: ['a', 'b'], sheet: 2, cut: 3 });
    expect(parseProgress('xx')).toEqual({ done: [] });
  });

  it('przełącza i oznacza grupowo', () => {
    let p = toggle({ done: [] }, 'b1');
    expect(p.done).toEqual(['b1']);
    p = toggle(p, 'b1');
    expect(p.done).toEqual([]);
    p = setDone({ done: ['x'], sheet: 1 }, ['a', 'b', 'x'], true);
    expect(p.done.sort()).toEqual(['a', 'b', 'x']);
    expect(p.sheet).toBe(1);
    expect(setDone(p, ['a'], false).done.sort()).toEqual(['b', 'x']);
  });
});
