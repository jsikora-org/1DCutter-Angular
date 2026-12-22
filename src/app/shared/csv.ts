/**
 * Import/eksport list formatek (CSV/TXT, wklejka z Excela). Kontrakt z woodworks nie jest jeszcze ustalony,
 * więc import jest tolerancyjny: wykrywa separator, nagłówek, cudzysłowy, BOM i przecinek dziesiętny,
 * a kolumny mapuje po nazwach (PL/EN) albo po pozycji. Eksport: domyślny format aplikacji
 * `nazwa;dlugosc;szerokosc;grubosc;ilosc;material;sloj;ksztalt` (UTF-8 z BOM, `;`, przecinek — otwiera się w Excelu).
 * ksztalt = narożniki formatki, która nie jest prostokątem (patrz shape.ts), puste = prostokąt.
 */
import { Outline, outlineFits, parseShape } from './shape';


export type FieldId = 'name' | 'length' | 'width' | 'thickness' | 'quantity' | 'material' | 'grain' | 'rotate' | 'shape';

export interface FieldDef {
  id: FieldId;
  label: string;
  required?: boolean;
}

export const FIELDS_1D: readonly FieldDef[] = [
  { id: 'name', label: 'Nazwa' },
  { id: 'length', label: 'Długość', required: true },
  { id: 'quantity', label: 'Ilość' },
];

export const FIELDS_2D: readonly FieldDef[] = [
  { id: 'name', label: 'Nazwa' },
  { id: 'length', label: 'Długość', required: true },
  { id: 'width', label: 'Szerokość', required: true },
  { id: 'thickness', label: 'Grubość' },
  { id: 'quantity', label: 'Ilość' },
  { id: 'material', label: 'Materiał' },
  { id: 'grain', label: 'Słój (bez obrotu)' },
  { id: 'rotate', label: 'Obrót dozwolony' },
  { id: 'shape', label: 'Kształt (narożniki)' },
];

/** Kolumna -> pole (albo null = pomiń). */
export type Mapping = (FieldId | null)[];

export interface ImportedRow {
  name: string | null;
  length: number;
  width: number | null;
  thickness: number | null;
  quantity: number;
  material: string | null;
  grain: boolean;
  /** Tylko dla formatek, które nie są prostokątem. */
  outline?: Outline;
}

export interface ImportResult {
  rows: ImportedRow[];
  /** Numery wierszy (1-based, jak w pliku) z problemami. */
  skipped: { line: number; reason: string }[];
  /** Wiersze wczytane jako prostokąt, bo ich kształt jest niepoprawny albo nie pasuje do wymiarów. */
  badShapes: number[];
}

const SYNONYMS: Record<FieldId, string[]> = {
  name: ['nazwa', 'name', 'opis', 'element', 'part', 'formatka', 'description', 'label'],
  length: ['dlugosc', 'dl', 'length', 'len', 'l', 'height', 'wysokosc', 'h', 'wys'],
  width: ['szerokosc', 'szer', 'width', 'w', 'sz'],
  thickness: ['grubosc', 'gr', 'thickness', 'thick', 't', 'grub'],
  quantity: ['ilosc', 'il', 'qty', 'quantity', 'count', 'szt', 'sztuk', 'pcs', 'ile', 'liczba'],
  material: ['material', 'plyta', 'dekor', 'kolor', 'board'],
  grain: ['sloj', 'slojel', 'grain', 'usloj', 'kierunek'],
  rotate: ['obrot', 'rotate', 'rotation', 'rot', 'obracaj'],
  shape: ['ksztalt', 'shape', 'outline', 'obrys', 'kontur', 'naroza', 'narozniki'],
};

// ------------------------------------------------------------------ parsowanie

export function parseCsv(text: string, delimiter?: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const delim = delimiter ?? detectDelimiter(clean);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (ch === delim) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

/** Separator, który daje najbardziej spójną liczbę kolumn (>1) w pierwszych wierszach. */
export function detectDelimiter(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '').slice(0, 20);
  let best = ';';
  let bestScore = -1;
  for (const d of ['\t', ';', ',', '|']) {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    if (counts.length === 0 || counts[0] === 0) continue;
    const consistent = counts.filter((c) => c === counts[0]).length;
    const score = consistent * 100 + counts[0];
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

function countOutsideQuotes(line: string, d: string): number {
  let n = 0;
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === d && !q) n++;
  }
  return n;
}

/** "1 234,5" / "1234.5" / "1.234,5" -> liczba; puste/niepoprawne -> null. */
export function parseNumber(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  let s = raw.replace(/[\s ]/g, '').replace(/mm$/i, '');
  if (s === '') return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseBool(raw: string | null | undefined): boolean | null {
  if (!raw) return null;
  const s = normalize(raw);
  if (['1', 'tak', 't', 'yes', 'y', 'true', 'x', 'prawda', 'v'].includes(s)) return true;
  if (['0', 'nie', 'n', 'no', 'false', 'falsz', '-'].includes(s)) return false;
  return null;
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]/g, '');
}

// ------------------------------------------------------------------ nagłówek i mapowanie

/** Nagłówek = pierwszy wiersz ma tekst tam, gdzie kolejne mają liczby (albo pasuje do znanych nazw). */
export function hasHeader(rows: string[][]): boolean {
  if (rows.length === 0) return false;
  const first = rows[0];
  if (first.some((c) => guessField(c) !== null)) return true;
  if (rows.length < 2) return false;
  return first.some((c, i) => parseNumber(c) === null && c !== '' && rows.slice(1, 6).some((r) => parseNumber(r[i]) !== null));
}

export function guessField(header: string): FieldId | null {
  const h = normalize(header);
  if (!h) return null;
  for (const [field, words] of Object.entries(SYNONYMS) as [FieldId, string[]][]) {
    if (words.includes(h)) return field;
  }
  for (const [field, words] of Object.entries(SYNONYMS) as [FieldId, string[]][]) {
    if (words.some((w) => w.length > 2 && h.startsWith(w))) return field;
  }
  return null;
}

/**
 * Mapowanie startowe: z nagłówka (po nazwach) albo po pozycji — pierwsza kolumna tekstowa to nazwa,
 * kolejne liczbowe to długość, (szerokość), ilość.
 */
export function guessMapping(rows: string[][], fields: readonly FieldDef[], header: boolean): Mapping {
  const columns = Math.max(0, ...rows.map((r) => r.length));
  const allowed = new Set(fields.map((f) => f.id));
  const mapping: Mapping = Array.from({ length: columns }, () => null);
  const used = new Set<FieldId>();
  if (header) {
    rows[0].forEach((h, i) => {
      const f = guessField(h);
      if (f && allowed.has(f) && !used.has(f)) {
        mapping[i] = f;
        used.add(f);
      }
    });
    if (used.size > 0) return mapping;
  }
  const sample = rows.slice(header ? 1 : 0, (header ? 1 : 0) + 10);
  const numericOrder: FieldId[] = (['length', 'width', 'quantity', 'thickness'] as FieldId[]).filter((f) => allowed.has(f));
  for (let i = 0; i < columns; i++) {
    const numeric = sample.length > 0 && sample.every((r) => parseNumber(r[i]) !== null);
    if (numeric) {
      const next = numericOrder.find((f) => !used.has(f));
      if (next) {
        mapping[i] = next;
        used.add(next);
      }
    } else if (!used.has('name') && allowed.has('name')) {
      mapping[i] = 'name';
      used.add('name');
    }
  }
  return mapping;
}

export function applyMapping(rows: string[][], mapping: Mapping, header: boolean, fields: readonly FieldDef[]): ImportResult {
  const out: ImportedRow[] = [];
  const skipped: { line: number; reason: string }[] = [];
  const badShapes: number[] = [];
  const col = (f: FieldId) => mapping.indexOf(f);
  const needsWidth = fields.some((f) => f.id === 'width' && f.required);
  rows.forEach((r, idx) => {
    if (header && idx === 0) return;
    const line = idx + 1;
    const get = (f: FieldId) => (col(f) >= 0 ? r[col(f)] : undefined);
    const length = parseNumber(get('length'));
    const width = parseNumber(get('width'));
    const qtyRaw = get('quantity');
    const quantity = qtyRaw === undefined || qtyRaw === '' ? 1 : parseNumber(qtyRaw);
    if (length === null || length <= 0) {
      skipped.push({ line, reason: 'brak poprawnej długości' });
      return;
    }
    if (needsWidth && (width === null || width <= 0)) {
      skipped.push({ line, reason: 'brak poprawnej szerokości' });
      return;
    }
    if (quantity === null || quantity < 1 || !Number.isInteger(quantity)) {
      skipped.push({ line, reason: 'niepoprawna ilość' });
      return;
    }
    const grain = parseBool(get('grain'));
    const rotate = parseBool(get('rotate'));
    const shape = get('shape')?.trim();
    const outline = shape ? parseShape(shape) : null;
    const fits = outline !== null && outlineFits(outline, length, width);
    if (shape && !fits) badShapes.push(line);
    out.push({
      name: get('name')?.trim() || null,
      length,
      width,
      thickness: parseNumber(get('thickness')),
      quantity,
      material: get('material')?.trim() || null,
      grain: grain ?? (rotate === null ? false : !rotate),
      ...(fits ? { outline } : {}),
    });
  });
  return { rows: out, skipped, badShapes };
}

// ------------------------------------------------------------------ zapamiętane mapowania

const PROFILE_PREFIX = 'onedcutter-import-profile:';

export function headerSignature(header: string[]): string {
  return header.map(normalize).join('|');
}

export function saveProfile(header: string[], mapping: Mapping): void {
  try {
    localStorage.setItem(PROFILE_PREFIX + headerSignature(header), JSON.stringify(mapping));
  } catch {
    // brak localStorage — trudno
  }
}

export function loadProfile(header: string[]): Mapping | null {
  try {
    const raw = localStorage.getItem(PROFILE_PREFIX + headerSignature(header));
    const m = raw ? (JSON.parse(raw) as Mapping) : null;
    return Array.isArray(m) && m.length === header.length ? m : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ eksport

export const EXPORT_HEADER_2D = ['nazwa', 'dlugosc', 'szerokosc', 'grubosc', 'ilosc', 'material', 'sloj', 'ksztalt'];
export const EXPORT_HEADER_1D = ['nazwa', 'dlugosc', 'ilosc'];

export function toCsv(header: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const fmt = (v: string | number | boolean | null | undefined): string => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'tak' : 'nie';
    if (typeof v === 'number') return String(v).replace('.', ',');
    return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  return '﻿' + [header, ...rows].map((r) => r.map(fmt).join(';')).join('\r\n') + '\r\n';
}

export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFileName(name: string): string {
  return (name || 'projekt').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'projekt';
}
