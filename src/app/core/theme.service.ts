import { Injectable, signal } from '@angular/core';

export const THEME_STORAGE_KEY = 'onedcutter-theme';

/**
 * Przełącznik jasny/ciemny jak w B2B-calculator: dark domyślny, light jako klasa
 * `light-theme` na <html>. Inline-script w index.html ustawia klasę przed
 * pierwszym renderem, serwis tylko synchronizuje stan.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly isLight = signal(document.documentElement.classList.contains('light-theme'));

  toggle(): void {
    const light = !this.isLight();
    this.isLight.set(light);
    document.documentElement.classList.toggle('light-theme', light);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, light ? 'light' : 'dark');
    } catch {
      // brak localStorage — motyw nie przetrwa odświeżenia
    }
  }
}
