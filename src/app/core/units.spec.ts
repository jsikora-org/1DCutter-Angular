import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { UnitService } from './units';

describe('UnitService', () => {
  let units: UnitService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    units = TestBed.inject(UnitService);
  });

  it('domyślnie mm, bez przeliczeń', () => {
    expect(units.unit()).toBe('mm');
    expect(units.toDisplay(720)).toBe(720);
    expect(units.fromDisplay(720)).toBe(720);
  });

  it('przelicza cm i cale w obie strony', () => {
    units.set('cm');
    expect(units.toDisplay(725)).toBe(72.5);
    expect(units.fromDisplay(72.5)).toBe(725);
    units.set('in');
    expect(units.toDisplay(25.4)).toBe(1);
    expect(units.fromDisplay(10)).toBe(254);
    expect(units.format(254)).toBe('10 in');
  });

  it('formatuje pole i długość bieżącą', () => {
    expect(units.formatArea(2_500_000)).toBe('2,5 m²');
    expect(units.formatRun(12_345)).toBe('12,3 mb');
    units.set('in');
    expect(units.formatRun(3048)).toBe('10 ft');
  });

  it('zapamiętuje wybór', () => {
    units.set('cm');
    expect(localStorage.getItem('onedcutter-unit')).toBe('cm');
  });
});
