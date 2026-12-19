import { groupParts } from './sheet-details';
import { defaultSheetProject } from './models';
import { normalizeSheetProject, parseResult2D } from './sheet-api';
import { validate } from './sheet.store';

describe('2D: normalizacja i walidacja', () => {
  it('uzupełnia brakujące opcje i konwertuje liczby', () => {
    const p = normalizeSheetProject({
      projectName: 'X',
      sheets: [{ name: '', length: '2800' as unknown as number, width: 2070, thickness: null, material: null, quantity: null, price: null }],
      parts: [],
    });
    expect(p.sheets[0]).toMatchObject({ name: null, length: 2800, quantity: null, price: 0 });
    expect(p.options.guillotine).toBe(true);
    expect(p.options.firstCut).toBe('AUTO');
  });

  it('waliduje wymiary i ilości', () => {
    const ok = defaultSheetProject();
    expect(validate(ok)).toBeNull();
    expect(validate({ ...ok, parts: [{ ...ok.parts[0], width: 0 }] })).toContain('formatek');
    expect(validate({ ...ok, parts: [{ ...ok.parts[0], quantity: 1.5 }] })).toContain('Ilość');
    expect(validate({ ...ok, sheets: [] })).toContain('płytę');
    expect(validate({ ...ok, options: { ...ok.options, kerf: 80 } })).toContain('Rzaz');
  });

  it('parseResult2D odrzuca śmieci', () => {
    expect(parseResult2D(null)).toBeNull();
    expect(parseResult2D('{"x":1}')).toBeNull();
    expect(parseResult2D('nie json')).toBeNull();
  });

  it('groupParts łączy te same pozycje w tej samej orientacji', () => {
    const p = (partIndex: number, rotated = false) => ({ partIndex, name: null, x: 0, y: 0, length: 10, width: 5, rotated });
    expect(groupParts([p(1), p(0), p(1), p(1, true)]).map((g) => [g.partIndex, g.count, g.rotated])).toEqual([
      [0, 1, false],
      [1, 2, false],
      [1, 1, true],
    ]);
  });
});
