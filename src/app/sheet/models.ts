import { Metrics } from '../shared/calc-history';
import { Outline } from '../shared/shape';
import { t } from '../core/i18n';

/** Rozkrój 2D — kształty zgodne z Model2D w backendzie. Wymiary w mm; długość = oś X (wzdłuż słoju). */

export interface Sheet {
  name: string | null;
  length: number | null;
  width: number | null;
  thickness: number | null;
  material: string | null;
  /** null = bez limitu */
  quantity: number | null;
  price: number | null;
  /** Resztka z magazynu (tylko w żądaniu liczenia). */
  offcut?: boolean;
  /** id pozycji magazynu, z której powstał ten wiersz (tylko w żądaniu). */
  inventoryId?: number;
}

export interface Part {
  name: string | null;
  length: number | null;
  width: number | null;
  thickness: number | null;
  material: string | null;
  quantity: number | null;
  /** Zachowaj kierunek słoju (bez obrotu). */
  grain: boolean;
  /** Okleina: L1/L2 = krawędzie długie, W1/W2 = krótkie. */
  edgeL1: boolean;
  edgeL2: boolean;
  edgeW1: boolean;
  edgeW2: boolean;
  /** Narożniki formatki, która nie jest prostokątem (długość × szerokość = prostokąt, z którego się ją wycina). */
  outline?: Outline | null;
}

export type FirstCut = 'AUTO' | 'LENGTH' | 'WIDTH';

export interface Options2D {
  kerf: number | null;
  trim: number | null;
  guillotine: boolean;
  firstCut: FirstCut;
  price: boolean;
  edgeThickness: number | null;
  subtractEdge: boolean;
  minOffcutLength: number | null;
  minOffcutWidth: number | null;
}

export interface SheetProject {
  id?: number;
  projectName: string;
  projectCreated?: string;
  projectModified?: string;
  sheets: Sheet[];
  parts: Part[];
  options: Options2D;
  projectResults: string | null;
  resultHistory?: string | null;
  workshopProgress?: string | null;
  shareToken?: string | null;
}

// ---------- wynik ----------

export interface PlacedPart {
  partIndex: number;
  name: string | null;
  x: number;
  y: number;
  length: number;
  width: number;
  rotated: boolean;
}

export interface Cut {
  order: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
}

export interface Offcut {
  x: number;
  y: number;
  length: number;
  width: number;
  usable: boolean;
}

export interface SheetLayout {
  stockIndex: number;
  name: string | null;
  length: number;
  width: number;
  trim: number;
  count: number;
  parts: PlacedPart[];
  cuts: Cut[] | null;
  offcuts: Offcut[];
  partsArea: number;
  utilization: number;
}

export interface UnplacedPart {
  partIndex: number;
  name: string | null;
  length: number;
  width: number;
  count: number;
  reason: string;
}

export interface StockUsage {
  stockIndex: number;
  name: string | null;
  length: number;
  width: number;
  used: number;
  available: number | null;
  cost: number;
}

export interface Summary {
  sheets: number;
  parts: number;
  sheetArea: number;
  partsArea: number;
  utilization: number;
  wasteArea: number;
  usableOffcutArea: number;
  cost: number;
  cuts: number;
  cutLength: number;
  edgeBanding: number;
  guillotine: boolean;
  timeMs: number;
}

export interface Result2D {
  sheets: SheetLayout[];
  unplaced: UnplacedPart[];
  stock: StockUsage[];
  summary: Summary;
  /** Zużyte resztki z magazynu i rozliczenie (frontend). */
  inventoryUsage?: { id: number; quantity: number; label: string }[];
  inventorySettled?: boolean;
  /** Materiał/grubość płyt z żądania (indeks = stockIndex) — do opisu nowych resztek. */
  sheetMeta?: { thickness: number | null; material: string | null }[];
}

export const MAX_SHEET_PROJECTS = 5;
export const ANON_MAX_SHEETS = 1;
export const ANON_MAX_PARTS = 10;

export function emptyPart(): Part {
  return {
    name: null,
    length: 600,
    width: 400,
    thickness: null,
    material: null,
    quantity: 1,
    grain: false,
    edgeL1: false,
    edgeL2: false,
    edgeW1: false,
    edgeW2: false,
  };
}

export function defaultOptions(kerf = 4, trim = 10): Options2D {
  return {
    kerf,
    trim,
    guillotine: true,
    firstCut: 'AUTO',
    price: false,
    edgeThickness: 0.8,
    subtractEdge: false,
    minOffcutLength: 200,
    minOffcutWidth: 100,
  };
}

export function defaultSheetProject(): SheetProject {
  return {
    projectName: 'Projekt 2D',
    sheets: [{ name: 'Płyta meblowa', length: 2800, width: 2070, thickness: 18, material: null, quantity: 10, price: 0 }],
    parts: [
      { ...emptyPart(), name: 'Bok', length: 720, width: 560, quantity: 2, grain: true, edgeL1: true },
      { ...emptyPart(), name: 'Wieniec', length: 564, width: 560, quantity: 2, edgeL1: true },
      { ...emptyPart(), name: 'Półka', length: 562, width: 520, quantity: 2, edgeL1: true },
    ],
    options: defaultOptions(),
    projectResults: null,
  };
}

/** Paleta kolorów formatek — ta sama pozycja listy = ten sam kolor (podgląd, lista, etykiety). */
const PALETTE = [
  '#8b5cf6', '#06b6d4', '#ec4899', '#22c55e', '#f59e0b', '#3b82f6', '#ef4444', '#14b8a6',
  '#a855f7', '#84cc16', '#f97316', '#0ea5e9', '#d946ef', '#10b981', '#eab308', '#6366f1',
];

export function partColor(index: number): string {
  return PALETTE[index % PALETTE.length];
}

export function edgeCount(p: Part): number {
  return +p.edgeL1 + +p.edgeL2 + +p.edgeW1 + +p.edgeW2;
}


export function metrics2D(r: Result2D): Metrics {
  const s = r.summary;
  return {
    units: s.sheets,
    material: s.sheetArea,
    utilization: s.utilization * 100,
    waste: s.wasteArea,
    cost: s.cost,
    cuts: s.cuts,
    patterns: r.sheets.length,
    missing: r.unplaced.reduce((n, u) => n + u.count, 0),
  };
}

export function label2D(p: SheetProject): string {
  const o = p.options;
  const mode = t(o.guillotine ? (o.firstCut === 'LENGTH' ? 'Gilotyna, pasy wzdłuż' : o.firstCut === 'WIDTH' ? 'Gilotyna, pasy w poprzek' : 'Gilotyna') : 'CNC');
  return `${mode} · ${t('rzaz')} ${o.kerf ?? 0} · ${t('obrzeże')} ${o.trim ?? 0}`;
}
