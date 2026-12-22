import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { UNIT_PIPES } from '../core/units';
import { Part, PlacedPart, SheetLayout, partColor } from './models';
import { TPipe } from '../core/i18n';
import { Outline, Point, labelPoint, placeOutline, shapeOf, sideSegments, svgPoints } from '../shared/shape';

let uid = 0;

interface EdgeLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Podgląd jednej płyty w skali (SVG, viewBox w mm). Formatki bez napisów — wymiary pokazuje pasek
 * informacyjny po najechaniu. Opcjonalnie numery pozycji i linie cięć z kolejnością.
 */
@Component({
  selector: 'app-sheet-svg',
  imports: [TPipe, ...UNIT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sheet-svg.html',
  styleUrl: './sheet-svg.scss',
})
export class SheetSvg {
  readonly layout = input.required<SheetLayout>();
  readonly parts = input.required<Part[]>();
  readonly highlighted = input<number | null>(null);
  readonly showCuts = input(false);
  readonly showNumbers = input(false);
  /** Wydruk: bez paska informacyjnego. */
  readonly printMode = input(false);
  /** Tryb warsztatowy: wyróżnione cięcie (numer) i gotowe formatki (indeksy w layout.parts). */
  readonly activeCut = input<number | null>(null);
  readonly doneParts = input<ReadonlySet<number> | null>(null);

  readonly hover = output<number | null>();
  readonly pick = output<number>();
  /** Kliknięta formatka jako indeks w layout.parts (tryb warsztatowy). */
  readonly pickPlaced = output<number>();

  protected readonly id = `sheet${++uid}`;
  protected readonly hovered = signal<PlacedPart | null>(null);

  protected readonly stroke = computed(() => Math.max(this.layout().length, this.layout().width) / 700);
  protected readonly fontSize = computed(() => Math.max(this.layout().length, this.layout().width) / 45);

  /** Kształty formatek, które nie są prostokątem, w układzie płyty (null = prostokąt). */
  protected readonly shapes = computed(() =>
    this.layout().parts.map((p) => {
      const src = this.source(p);
      const own = shapeOf(src);
      if (!src || !own) return null;
      const outline = placeOutline(own, { length: src.length!, width: src.width! }, p);
      return { outline, points: svgPoints(outline), label: labelPoint(outline) };
    }),
  );

  protected color(i: number): string {
    return partColor(i);
  }

  protected source(p: PlacedPart): Part | undefined {
    return this.parts()[p.partIndex];
  }

  /** Okleina na krawędziach umieszczonej formatki (z uwzględnieniem obrotu). */
  protected edges(p: PlacedPart, shape: Outline | null = null): EdgeLine[] {
    const src = this.source(p);
    if (!src) return [];
    const inset = this.stroke() * 2.5;
    const x1 = p.x + inset;
    const y1 = p.y + inset;
    const x2 = p.x + p.length - inset;
    const y2 = p.y + p.width - inset;
    const top = { x1, y1, x2, y2: y1 };
    const bottom = { x1, y1: y2, x2, y2 };
    const left = { x1, y1, x2: x1, y2 };
    const right = { x1: x2, y1, x2, y2 };
    const [l1, l2, w1, w2] = p.rotated ? [left, right, bottom, top] : [top, bottom, left, right];
    const out: EdgeLine[] = [];
    if (src.edgeL1) out.push(l1);
    if (src.edgeL2) out.push(l2);
    if (src.edgeW1) out.push(w1);
    if (src.edgeW2) out.push(w2);
    if (!shape) return out;
    // Na kształcie okleina idzie tylko po tej części boku, która zostaje po docięciu.
    return out.flatMap((e) => {
      const axis = e.x1 === e.x2 ? 0 : 1;
      const at = e === left ? p.x : e === right ? p.x + p.length : e === top ? p.y : p.y + p.width;
      return sideSegments(shape, axis, at).map(([a, b]: [Point, Point]) =>
        axis === 0 ? { x1: e.x1, x2: e.x2, y1: a[1], y2: b[1] } : { x1: a[0], x2: b[0], y1: e.y1, y2: e.y2 });
    });
  }

  protected isShaped(p: PlacedPart): boolean {
    return shapeOf(this.source(p)) !== null;
  }

  protected labelFits(p: PlacedPart): boolean {
    return Math.min(p.length, p.width) > this.fontSize() * 1.6;
  }

  protected enter(p: PlacedPart): void {
    this.hovered.set(p);
    this.hover.emit(p.partIndex);
  }

  protected leave(): void {
    this.hovered.set(null);
    this.hover.emit(null);
  }

  protected edgeLabel(p: PlacedPart): string {
    const src = this.source(p);
    if (!src) return '';
    const n = +src.edgeL1 + +src.edgeL2 + +src.edgeW1 + +src.edgeW2;
    return n === 0 ? '' : `okleina: ${n} ${n === 1 ? 'krawędź' : 'krawędzie'}`;
  }
}
