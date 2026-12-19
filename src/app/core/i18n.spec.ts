import { EN, EN_PATTERNS } from './i18n-en';
import { t } from './i18n';

describe('i18n', () => {
  it('PL (domyślnie w testach): zwraca tekst i podstawia parametry', () => {
    expect(t('Wczytano {0} z {1}', 3, 5)).toBe('Wczytano 3 z 5');
  });

  it('słownik EN zachowuje parametry {n} z klucza', () => {
    for (const [pl, en] of Object.entries(EN)) {
      const p = (pl.match(/\{\d+\}/g) ?? []).sort();
      const e = (en.match(/\{\d+\}/g) ?? []).sort();
      expect(e, `${pl} -> ${en}`).toEqual(p);
    }
  });

  it('wzorce tłumaczą komunikaty z liczbami', () => {
    const hit = EN_PATTERNS.find(([re]) => re.test('Maksymalnie 5000 formatek łącznie.'));
    expect(hit && 'Maksymalnie 5000 formatek łącznie.'.replace(hit[0], hit[1])).toBe('Maximum 5000 parts in total.');
  });
});
