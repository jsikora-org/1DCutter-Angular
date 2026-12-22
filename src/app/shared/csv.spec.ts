import {
  EXPORT_HEADER_2D,
  FIELDS_1D,
  FIELDS_2D,
  applyMapping,
  detectDelimiter,
  guessField,
  guessMapping,
  hasHeader,
  parseCsv,
  parseNumber,
  toCsv,
} from './csv';
import { formatShape } from './shape';

describe('parseCsv', () => {
  it('wykrywa średnik, przecinek i tabulator', () => {
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(detectDelimiter('a\tb\tc\n1\t2\t3')).toBe('\t');
  });

  it('obsługuje cudzysłowy, podwójne cudzysłowy, BOM i CRLF', () => {
    const rows = parseCsv('﻿nazwa;opis\r\n"Bok; lewy";"ma ""cudzysłów"""\r\n');
    expect(rows).toEqual([
      ['nazwa', 'opis'],
      ['Bok; lewy', 'ma "cudzysłów"'],
    ]);
  });

  it('pomija puste wiersze', () => {
    expect(parseCsv('1;2\n\n;\n3;4')).toEqual([
      ['1', '2'],
      ['3', '4'],
    ]);
  });
});

describe('parseNumber', () => {
  it.each([
    ['720', 720],
    ['720,5', 720.5],
    ['720.5', 720.5],
    ['1 234,5', 1234.5],
    ['1.234,5', 1234.5],
    ['1,234.5', 1234.5],
    ['600mm', 600],
    ['', null],
    ['abc', null],
  ])('%s -> %s', (raw, expected) => {
    expect(parseNumber(raw)).toBe(expected);
  });
});

describe('nagłówek i mapowanie', () => {
  it('rozpoznaje nagłówek PL/EN i mapuje kolumny po nazwach', () => {
    const rows = parseCsv('Name;Height;Width;Thickness;Count;Material\nBok;720;560;18;2;Biała');
    expect(hasHeader(rows)).toBe(true);
    expect(guessMapping(rows, FIELDS_2D, true)).toEqual(['name', 'length', 'width', 'thickness', 'quantity', 'material']);
  });

  it('rozpoznaje polskie nazwy z ogonkami', () => {
    expect(guessField('Długość')).toBe('length');
    expect(guessField('Szerokość [mm]')).toBe('width');
    expect(guessField('Ilość szt.')).toBe('quantity');
    expect(guessField('Słój')).toBe('grain');
  });

  it('bez nagłówka mapuje po pozycji: tekst = nazwa, liczby = długość, szerokość, ilość', () => {
    const rows = parseCsv('Bok\t720\t560\t2\nPółka\t562\t520\t3');
    expect(hasHeader(rows)).toBe(false);
    expect(guessMapping(rows, FIELDS_2D, false)).toEqual(['name', 'length', 'width', 'quantity']);
    expect(guessMapping(parseCsv('1200;4\n800;4'), FIELDS_1D, false)).toEqual(['length', 'quantity']);
  });

  it('wiersze z błędami są pomijane z numerem linii', () => {
    const rows = parseCsv('dlugosc;szerokosc;ilosc\n720;560;2\nabc;560;1\n500;0;1\n400;300;1,5');
    const r = applyMapping(rows, ['length', 'width', 'quantity'], true, FIELDS_2D);
    expect(r.rows).toHaveLength(1);
    expect(r.skipped.map((s) => s.line)).toEqual([3, 4, 5]);
  });

  it('brak ilości = 1; obrót dozwolony "nie" = słój', () => {
    const rows = parseCsv('dlugosc;szerokosc;obrot\n720;560;nie\n500;400;tak');
    const r = applyMapping(rows, ['length', 'width', 'rotate'], true, FIELDS_2D);
    expect(r.rows.map((x) => [x.quantity, x.grain])).toEqual([
      [1, true],
      [1, false],
    ]);
  });
});

describe('eksport -> import (round trip)', () => {
  it('format domyślny wraca bez strat', () => {
    const csv = toCsv(EXPORT_HEADER_2D, [
      ['Bok; lewy', 720.5, 560, 18, 2, 'Biała', true],
      ['Półka', 562, 520, null, 3, null, false],
    ]);
    const rows = parseCsv(csv);
    expect(hasHeader(rows)).toBe(true);
    const mapping = guessMapping(rows, FIELDS_2D, true);
    const r = applyMapping(rows, mapping, true, FIELDS_2D);
    expect(r.skipped).toEqual([]);
    expect(r.rows).toEqual([
      { name: 'Bok; lewy', length: 720.5, width: 560, thickness: 18, quantity: 2, material: 'Biała', grain: true },
      { name: 'Półka', length: 562, width: 520, thickness: null, quantity: 3, material: null, grain: false },
    ]);
  });

  it('kształt z pliku woodworks trafia do formatki, a niepasujący jest zgłaszany', () => {
    const rows = parseCsv(
      '\uFEFFnazwa;dlugosc;szerokosc;grubosc;ilosc;material;sloj;ksztalt\r\n' +
        'Wieniec;500;600;18;1;Biała;;0x600 0x0 300x0 500x200 500x600\r\nBok;720;560;18;2;Biała;;\r\nZły;500;600;18;1;Biała;;0x0 400x0 0x600\r\nStary;5;6',
    );
    const mapping = guessMapping(rows, FIELDS_2D, true);
    expect(mapping[7]).toBe('shape');
    const r = applyMapping(rows, mapping, true, FIELDS_2D);
    expect(r.rows.map((x) => x.outline?.length)).toEqual([5, undefined, undefined, undefined]);
    expect(r.badShapes).toEqual([4]);
    expect(r.skipped).toEqual([]);
    const csv = toCsv(EXPORT_HEADER_2D, [['Wieniec', 500, 600, 18, 1, 'Biała', false, formatShape(r.rows[0].outline)]]);
    const again = parseCsv(csv);
    expect(applyMapping(again, guessMapping(again, FIELDS_2D, true), true, FIELDS_2D).rows[0]).toEqual(r.rows[0]);
  });
});
