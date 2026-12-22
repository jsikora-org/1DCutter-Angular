import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UnitService } from '../core/units';
import { Outline, Point, labelPoint, signedArea, svgPoints } from '../shared/shape';

interface Note {
  x: number;
  y: number;
  text: string;
}

/** Bok krótszy niż ta część formatki należy do łuku albo nie zmieści opisu. */
const SHORT = 0.09;

/** Opisy boków; ciąg krótkich odcinków po okręgu dostaje jeden opis z promieniem. */
export function shapeNotes(o: Outline, size: number, format: (v: number) => string): Note[] {
  const out: Note[] = [];
  const side = Math.sign(signedArea(o));
  const n = o.length;
  const len = o.map((p, i) => Math.hypot(o[(i + 1) % n][0] - p[0], o[(i + 1) % n][1] - p[1]));
  const short = len.map((l) => l < size * SHORT);
  const at = (a: Point, b: Point, text: string) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const off = size * 0.07 * side;
    out.push({ x: (a[0] + b[0]) / 2 + ((b[1] - a[1]) / l) * off, y: (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l) * off, text });
  };
  const start = Math.max(0, short.findIndex((s) => !s));
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n;
    if (!short[i]) {
      at(o[i], o[(i + 1) % n], format(len[i]));
      continue;
    }
    let run = 1;
    while (k + run < n && short[(i + run) % n]) run++;
    if (run >= 4) {
      const mid = (i + Math.floor(run / 2)) % n;
      const r = radius(Array.from({ length: run + 1 }, (_, j) => o[(i + j) % n]));
      // Ćwiartka: jej końce dzieli dokładnie promień w obu kierunkach. Inny łuk da się tylko oszacować.
      const end = o[(i + run) % n];
      const dx = Math.abs(end[0] - o[i][0]);
      const quarter = r !== null && Math.abs(dx - Math.abs(end[1] - o[i][1])) < 0.01 && Math.abs(r - dx) < 3;
      if (r) at(o[mid], o[(mid + 1) % n], quarter ? `R${format(dx)}` : `R≈${format(Math.round(r))}`);
    } else {
      for (let j = 0; j < run; j++) at(o[(i + j) % n], o[(i + j + 1) % n], format(len[(i + j) % n]));
    }
    k += run - 1;
  }
  return out;
}

/** Promień okręgu najlepiej dopasowanego do punktów: narożniki w pliku są zaokrąglone do mm, trzy punkty dawałyby błąd. */
function radius(points: Point[]): number | null {
  const n = points.length;
  const mx = points.reduce((t, p) => t + p[0], 0) / n;
  const my = points.reduce((t, p) => t + p[1], 0) / n;
  let [xx, yy, xy, xz, yz] = [0, 0, 0, 0, 0];
  for (const p of points) {
    const x = p[0] - mx;
    const y = p[1] - my;
    const z = x * x + y * y;
    xx += x * x;
    yy += y * y;
    xy += x * y;
    xz += x * z;
    yz += y * z;
  }
  const det = xx * yy - xy * xy;
  if (Math.abs(det) < 1e-6) return null;
  const cx = (xz * yy - yz * xy) / (2 * det);
  const cy = (yz * xx - xz * xy) / (2 * det);
  return Math.sqrt(cx * cx + cy * cy + (xx + yy) / n);
}

/** Rysunek formatki do docięcia: kształt w prostokącie, z którego powstaje, z długościami boków. */
@Component({
  selector: 'app-shape-drawing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="viewBox()" preserveAspectRatio="xMidYMid meet" role="img" [attr.aria-label]="name()">
      <rect x="0" y="0" [attr.width]="length()" [attr.height]="width()" fill="none" stroke="#999" [attr.stroke-width]="size() / 300"
        [attr.stroke-dasharray]="size() / 60" />
      <polygon [attr.points]="points()" [attr.fill]="color()" fill-opacity="0.25" stroke="currentColor" [attr.stroke-width]="size() / 150" />
      <text [attr.x]="center()[0]" [attr.y]="center()[1]" [attr.font-size]="size() / 11" font-weight="700" class="t">{{ no() }}</text>
      @for (n of notes(); track $index) {
        <text [attr.x]="n.x" [attr.y]="n.y" [attr.font-size]="size() / 20" class="t">{{ n.text }}</text>
      }
    </svg>
  `,
  styles: `
    svg { display: block; width: 100%; height: 100%; }
    .t { fill: currentColor; text-anchor: middle; dominant-baseline: central; font-family: 'JetBrains Mono', monospace; }
  `,
})
export class ShapeDrawing {
  readonly outline = input.required<Outline>();
  readonly length = input.required<number>();
  readonly width = input.required<number>();
  readonly no = input.required<number>();
  readonly name = input('');
  readonly color = input('#888');
  private readonly units = inject(UnitService);

  protected readonly size = computed(() => Math.max(this.length(), this.width()));
  protected readonly points = computed(() => svgPoints(this.outline()));
  protected readonly center = computed(() => labelPoint(this.outline()));
  protected readonly notes = computed(() => shapeNotes(this.outline(), this.size(), (v) => this.units.format(Math.round(v * 10) / 10, true)));
  protected readonly viewBox = computed(() => {
    const m = this.size() * 0.13;
    return `${-m} ${-m} ${this.length() + 2 * m} ${this.width() + 2 * m}`;
  });
}
