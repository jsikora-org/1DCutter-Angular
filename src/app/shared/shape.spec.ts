import { labelPoint, normalizeOutline, outlineFits, parseShape, placeOutline, shapeMismatch, shapeOf, sideSegments, signedArea, svgPoints, Outline } from './shape';

const CUT: Outline = [[0, 0], [600, 0], [600, 200], [400, 400], [0, 400]];

describe('kształt formatki', () => {
  it('czyta narożniki, a zły zapis odrzuca', () => {
    expect(parseShape('0x0 600x0 600x200 400x400 0x400')).toEqual(CUT);
    expect(parseShape('0x0 10,5x0 10.5X7×')).toBeNull();
    expect(parseShape('0x0 10,5x0 10.5x7')).toEqual([[0, 0], [10.5, 0], [10.5, 7]]);
    for (const bad of ['0x0 10x0', '0x0 5x0 10x0', '0x0 -5x0 5x5', 'okrągła', '']) expect(parseShape(bad)).toBeNull();
    expect(normalizeOutline([[0, 0], [1, null], [2, 2]])).toBeNull();
    expect(normalizeOutline(undefined)).toBeNull();
  });

  it('po zmianie wymiaru kształt nie pasuje, po cofnięciu wraca', () => {
    expect(outlineFits(CUT, 600, 400)).toBe(true);
    expect(shapeOf({ length: 600, width: 400, outline: CUT })).toBe(CUT);
    expect(shapeOf({ length: 610, width: 400, outline: CUT })).toBeNull();
    expect(shapeMismatch({ length: 610, width: 400, outline: CUT })).toBe(true);
    expect(shapeMismatch({ length: 610, width: 400 })).toBe(false);
  });

  it('obrót na płycie jest obrotem, nie odbiciem', () => {
    const part = { length: 600, width: 400 };
    expect(placeOutline(CUT, part, { x: 10, y: 20, length: 600, width: 400, rotated: false })[2]).toEqual([610, 220]);
    const turned = placeOutline(CUT, part, { x: 0, y: 0, length: 400, width: 600, rotated: true });
    expect(svgPoints(turned)).toBe('0,600 0,0 200,0 400,200 400,600');
    expect(Math.sign(signedArea(turned))).toBe(Math.sign(signedArea(CUT)));
  });

  it('okleina tylko tam, gdzie bok prostokąta zostaje; numer wewnątrz kształtu', () => {
    expect(sideSegments(CUT, 1, 400)).toEqual([[[400, 400], [0, 400]]]);
    expect(sideSegments(CUT, 0, 600)).toEqual([[[600, 0], [600, 200]]]);
    const u: Outline = [[0, 0], [100, 0], [100, 300], [300, 300], [300, 0], [400, 0], [400, 400], [0, 400]];
    const [x, y] = labelPoint(u);
    expect(x < 100 || x > 300 || y > 300).toBe(true);
  });
});
