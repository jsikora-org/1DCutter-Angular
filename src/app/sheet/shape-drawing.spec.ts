import { Outline } from '../shared/shape';
import { shapeNotes } from './shape-drawing';

describe('opis boków kształtu', () => {
  it('podaje długość każdego boku', () => {
    const o: Outline = [[0, 0], [600, 0], [600, 200], [400, 400], [0, 400]];
    expect(shapeNotes(o, 600, (v) => String(Math.round(v)))).toMatchObject([{ text: '600' }, { text: '200' }, { text: '283' }, { text: '400' }, { text: '400' }]);
    // Opis górnego boku leży nad kształtem, dolnego pod nim
    const n = shapeNotes(o, 600, String);
    expect(n[0].y).toBeLessThan(0);
    expect(n[3].y).toBeGreaterThan(400);
  });

  it('łuk z odcinków opisuje promieniem', () => {
    for (const r of [120, 282, 300, 451]) {
      const arc = Array.from({ length: 25 }, (_, i): [number, number] => {
        const a = (Math.PI / 2) * (i / 24);
        return [Math.round(200 + r * Math.cos(a)), Math.round(100 + r * Math.sin(a))];
      });
      const notes = shapeNotes([[0, 0], [200 + r, 0], ...arc, [0, 100 + r]], 200 + r, (v) => String(Math.round(v))).map((n) => n.text);
      expect(notes).toHaveLength(5);
      expect(notes.filter((t) => t.startsWith('R'))).toEqual([`R${r}`]);
    }
    const eighth = Array.from({ length: 13 }, (_, i): [number, number] => [300 * Math.cos((Math.PI / 48) * i), 300 * Math.sin((Math.PI / 48) * i)]);
    expect(shapeNotes([[0, 0], ...eighth], 300, String).map((n) => n.text)).toContain('R≈300');
  });
});
