import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Part } from './models';
import { TPipe } from '../core/i18n';

type EdgeKey = 'edgeL1' | 'edgeL2' | 'edgeW1' | 'edgeW2';

/** Okleina: miniatura formatki, kliknięcie krawędzi włącza/wyłącza okleinę. L = krawędzie długie (góra/dół). */
@Component({
  selector: 'app-edge-picker',
  imports: [TPipe, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 40 24" class="picker" role="group" [attr.aria-label]="'Okleina krawędzi' | t"
      [matTooltip]="'Okleina: kliknij krawędź (góra/dół = długie, boki = krótkie)' | t">
      <rect x="6" y="5" width="28" height="14" class="body" />
      @for (e of edges; track e.key) {
        <line [attr.x1]="e.x1" [attr.y1]="e.y1" [attr.x2]="e.x2" [attr.y2]="e.y2" class="edge"
          [class.edge--on]="part()[e.key]" (click)="toggle.emit(e.key)" (keydown.enter)="toggle.emit(e.key)"
          (keydown.space)="toggle.emit(e.key)" tabindex="0" role="switch" [attr.aria-checked]="part()[e.key]"
          [attr.aria-label]="e.label" />
      }
    </svg>
  `,
  styles: `
    :host { display: inline-flex; }
    .picker { width: 44px; height: 26px; cursor: pointer; }
    .body { fill: var(--oc-field-bg); stroke: var(--oc-glass-border); stroke-width: 1; }
    .edge { stroke: var(--oc-glass-border); stroke-width: 4; stroke-linecap: round; outline: none; }
    .edge:hover, .edge:focus-visible { stroke: var(--oc-text-dim); }
    .edge--on { stroke: var(--oc-accent-cyan) !important; }
  `,
})
export class EdgePicker {
  readonly part = input.required<Part>();
  readonly toggle = output<EdgeKey>();

  protected readonly edges: { key: EdgeKey; label: string; x1: number; y1: number; x2: number; y2: number }[] = [
    { key: 'edgeL1', label: 'Krawędź długa 1', x1: 8, y1: 3, x2: 32, y2: 3 },
    { key: 'edgeL2', label: 'Krawędź długa 2', x1: 8, y1: 21, x2: 32, y2: 21 },
    { key: 'edgeW1', label: 'Krawędź krótka 1', x1: 3, y1: 7, x2: 3, y2: 17 },
    { key: 'edgeW2', label: 'Krawędź krótka 2', x1: 37, y1: 7, x2: 37, y2: 17 },
  ];
}
