import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UnitService } from '../core/units';
import qrcode from 'qrcode-generator';
import { Part, Result2D, SheetProject, partColor } from './models';
import { t } from '../core/i18n';
import { Outline, Point, placeOutline, shapeOf, sideSegments, svgPoints } from '../shared/shape';

interface Label {
  no: string;
  name: string;
  dims: string;
  /** Oklejane krawędzie na rysunku (na kształcie tylko te fragmenty boków, które zostają). */
  edges: [Point, Point][];
  sheet: string;
  material: string;
  color: string;
  /** Kształt wpisany w ramkę rysunku (null = prostokąt). */
  shape: string | null;
  qr: string;
}

/**
 * Etykiety na formatki (arkusz A4 3 × 8, 70 × 37 mm): nazwa, wymiar, okleina, numer płyty, kod QR
 * z identyfikatorem. Jedna etykieta na każdą fizyczną formatkę, w kolejności płyt.
 */
@Component({
  selector: 'app-sheet-labels',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sheetA4">
      @for (l of labels(); track $index) {
        <div class="label">
          <div class="label__main">
            <div class="label__name"><span class="dot" [style.background]="l.color"></span>{{ l.no }} · {{ l.name }}</div>
            <div class="label__dims">{{ l.dims }}</div>
            <div class="label__meta">{{ l.sheet }}@if (l.material) { · {{ l.material }} }</div>
            <svg viewBox="0 0 30 18" class="label__edges" aria-hidden="true">
              <rect x="3" y="3" width="24" height="12" fill="none" stroke="#999" stroke-width="0.6" [attr.stroke-dasharray]="l.shape ? 1 : null" />
              @if (l.shape) { <polygon [attr.points]="l.shape" fill="#ddd" stroke="#000" stroke-width="0.6" /> }
              @for (e of l.edges; track $index) {
                <line [attr.x1]="e[0][0]" [attr.y1]="e[0][1]" [attr.x2]="e[1][0]" [attr.y2]="e[1][1]" stroke="#000" stroke-width="2" />
              }
            </svg>
          </div>
          <img class="label__qr" [src]="l.qr" alt="" />
        </div>
      }
    </div>
  `,
  styles: `
    @page { size: A4; margin: 10mm 0; }
    .sheetA4 { display: grid; grid-template-columns: repeat(3, 70mm); grid-auto-rows: 37mm; justify-content: center; }
    .label { box-sizing: border-box; display: flex; gap: 2mm; padding: 2.5mm 3mm; border: 0.2mm dashed #ccc; break-inside: avoid;
      font-family: 'Space Grotesk', sans-serif; color: #000; overflow: hidden; }
    .label__main { flex: 1; display: flex; flex-direction: column; gap: 0.6mm; min-width: 0; }
    .label__name { font-weight: 700; font-size: 9pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .label__dims { font-family: 'JetBrains Mono', monospace; font-size: 11pt; font-weight: 600; }
    .label__meta { font-size: 7pt; color: #444; }
    .label__edges { width: 15mm; height: 9mm; }
    .label__qr { width: 20mm; height: 20mm; align-self: center; image-rendering: pixelated; }
    .dot { display: inline-block; width: 2.5mm; height: 2.5mm; border-radius: 0.5mm; margin-right: 1mm; vertical-align: 0; }
  `,
})
export class SheetLabels {
  readonly result = input.required<Result2D>();
  readonly project = input.required<SheetProject>();
  private readonly units = inject(UnitService);

  protected readonly labels = computed<Label[]>(() => {
    const out: Label[] = [];
    const parts = this.project().parts;
    let sheetNo = 1;
    for (const layout of this.result().sheets) {
      for (let k = 0; k < layout.count; k++, sheetNo++) {
        for (const p of layout.parts) {
          const src = parts[p.partIndex];
          const own = shapeOf(src);
          const name = p.name || t('Formatka {0}', p.partIndex + 1);
          const len = Math.max(p.length, p.width);
          const wid = Math.min(p.length, p.width);
          const code = `${this.project().projectName} | ${p.partIndex + 1} ${name} | ${src?.length ?? len}x${src?.width ?? wid} | P${sheetNo}`;
          out.push({
            no: `#${p.partIndex + 1}`,
            name,
            dims: `${this.units.format(src?.length ?? len, true)} × ${this.units.format(src?.width ?? wid)}`,
            edges: src ? edgeLines(src, own) : [],
            sheet: t('płyta {0}', sheetNo),
            material: [src?.material, src?.thickness ? this.units.format(src.thickness) : null].filter(Boolean).join(' '),
            color: partColor(p.partIndex),
            shape: own ? svgPoints(placeOutline(own, { length: src.length!, width: src.width! }, FRAME)) : null,
            qr: qrDataUrl(code),
          });
        }
      }
    }
    return out;
  });
}

const FRAME = { x: 3, y: 3, length: 24, width: 12, rotated: false };

function edgeLines(p: Part, shape: Outline | null): [Point, Point][] {
  const length = p.length ?? 1;
  const width = p.width ?? 1;
  const o: Outline = shape ?? [[0, 0], [length, 0], [length, width], [0, width]];
  return [
    ...(p.edgeL1 ? sideSegments(o, 1, 0) : []),
    ...(p.edgeL2 ? sideSegments(o, 1, width) : []),
    ...(p.edgeW1 ? sideSegments(o, 0, 0) : []),
    ...(p.edgeW2 ? sideSegments(o, 0, length) : []),
  ].map((s) => placeOutline(s, { length, width }, FRAME) as [Point, Point]);
}

function qrDataUrl(text: string): string {
  const qr = qrcode(0, 'M');
  qr.addData(unescape(encodeURIComponent(text)));
  qr.make();
  return qr.createDataURL(2, 0);
}
