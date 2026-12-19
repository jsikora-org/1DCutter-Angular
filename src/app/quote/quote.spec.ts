import { DEFAULT_QUOTE, autoLines, parseSettings, totals } from './quote';

describe('wycena', () => {
  it('pozycje automatyczne 2D: materiał, okleina, cięcie', () => {
    const lines = autoLines(
      { mode: '2D', material: [{ name: 'Płyta', qty: 3, unit: 'szt.', price: 200 }], edgeMeters: 12.345, cutMeters: 30, cuts: 40 },
      DEFAULT_QUOTE,
    );
    expect(lines.map((l) => [l.name, l.qty, l.price])).toEqual([
      ['Płyta', 3, 200],
      ['Okleinowanie', 12.35, 3],
      ['Cięcie (piła formatowa)', 30, 2],
    ]);
  });

  it('1D liczy cięcie za sztukę, pomija zerowe stawki', () => {
    expect(autoLines({ mode: '1D', material: [], edgeMeters: 0, cutMeters: 0, cuts: 9 }, DEFAULT_QUOTE)).toEqual([
      { name: 'Cięcie', qty: 9, unit: 'szt.', price: 1 },
    ]);
    expect(autoLines({ mode: '1D', material: [], edgeMeters: 0, cutMeters: 0, cuts: 9 }, { ...DEFAULT_QUOTE, cutPricePerCut: 0 })).toEqual([]);
  });

  it('marża i VAT', () => {
    const t = totals(
      [
        { name: 'A', qty: 2, unit: 'szt.', price: 100 },
        { name: 'B', qty: 1, unit: 'h', price: 50 },
        { name: '', qty: 1, unit: '', price: 999 },
      ],
      20,
      23,
    );
    expect(t.subtotal).toBe(250);
    expect(t.margin).toBe(50);
    expect(t.net).toBe(300);
    expect(t.vat).toBe(69);
    expect(t.gross).toBe(369);
    expect(t.lines).toHaveLength(2);
  });

  it('ustawienia: domyślne przy braku/śmieciach', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_QUOTE);
    expect(parseSettings('{"marginPct":30}').marginPct).toBe(30);
    expect(parseSettings('xx')).toEqual(DEFAULT_QUOTE);
  });
});
