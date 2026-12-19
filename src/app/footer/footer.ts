import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { TPipe } from '../core/i18n';

interface FooterApp {
  url: string;
  label: string;
  icon: string;
  /** Ta aplikacja — link zostaje w tej samej karcie także lokalnie/na innej domenie. */
  self?: boolean;
}

@Component({
  selector: 'app-footer',
  imports: [TPipe, MatButtonModule, MatIconModule, MatDividerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class Footer {
  // Rok liczony dynamicznie, żeby copyright nie wymagał ręcznej aktualizacji co roku.
  protected readonly currentYear = new Date().getFullYear();

  protected readonly apps: readonly FooterApp[] = [
    { url: 'https://cutter.jsikora.uk/', label: 'Cutting optimizer', icon: 'straighten', self: true },
    { url: 'https://b2b.jsikora.uk/', label: 'B2B Calculator', icon: 'payments' },
    { url: 'https://holidays.jsikora.uk/', label: 'Holiday Optimizer', icon: 'flight_takeoff' },
    { url: 'https://proporcje.jsikora.uk/', label: 'Kalkulator proporcji', icon: 'calculate' },
    { url: 'https://conficast.cc/', label: 'Conficast', icon: 'podcasts' },
  ];

  /** Link do strony, na której jesteśmy, otwiera się w tej samej karcie (pozostałe w nowej). */
  protected isCurrent(app: FooterApp): boolean {
    return app.self === true || new URL(app.url).hostname === location.hostname;
  }
}
