import { t } from '../core/i18n';

/** Wycena: pozycje (auto z wyniku + własne), marża, VAT. Czyste funkcje — testowane w quote.spec.ts. */

export interface QuoteLine {
  name: string;
  qty: number;
  unit: string;
  price: number;
}

export interface QuoteSettings {
  edgePricePerM: number;
  cutPricePerM: number;
  cutPricePerCut: number;
  marginPct: number;
  vatPct: number;
  validityDays: number;
  notes: string;
  extraLines: QuoteLine[];
}

export const DEFAULT_QUOTE: QuoteSettings = {
  edgePricePerM: 3,
  cutPricePerM: 2,
  cutPricePerCut: 1,
  marginPct: 20,
  vatPct: 23,
  validityDays: 14,
  notes: '',
  extraLines: [],
};

/** Dane z wyniku, z których powstają pozycje automatyczne. */
export interface QuoteSource {
  mode: '1D' | '2D';
  material: QuoteLine[];
  edgeMeters: number;
  cutMeters: number;
  cuts: number;
}

export interface QuoteTotals {
  lines: QuoteLine[];
  subtotal: number;
  margin: number;
  net: number;
  vat: number;
  gross: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

export function autoLines(src: QuoteSource, s: QuoteSettings): QuoteLine[] {
  const lines = src.material.filter((l) => l.qty > 0).map((l) => ({ ...l }));
  if (src.mode === '2D' && src.edgeMeters > 0 && s.edgePricePerM > 0) {
    lines.push({ name: t('Okleinowanie'), qty: round2(src.edgeMeters), unit: t('mb'), price: s.edgePricePerM });
  }
  if (src.mode === '2D' && src.cutMeters > 0 && s.cutPricePerM > 0) {
    lines.push({ name: t('Cięcie (piła formatowa)'), qty: round2(src.cutMeters), unit: t('mb'), price: s.cutPricePerM });
  }
  if (src.mode === '1D' && src.cuts > 0 && s.cutPricePerCut > 0) {
    lines.push({ name: t('Cięcie'), qty: src.cuts, unit: t('szt.'), price: s.cutPricePerCut });
  }
  return lines;
}

export function totals(lines: QuoteLine[], marginPct: number, vatPct: number): QuoteTotals {
  const valid = lines.filter((l) => l.name.trim() !== '' && l.qty > 0);
  const subtotal = round2(valid.reduce((s, l) => s + l.qty * l.price, 0));
  const margin = round2((subtotal * Math.max(0, marginPct)) / 100);
  const net = round2(subtotal + margin);
  const vat = round2((net * Math.max(0, vatPct)) / 100);
  return { lines: valid, subtotal, margin, net, vat, gross: round2(net + vat) };
}

export function parseSettings(json: string | null | undefined): QuoteSettings {
  if (!json) return { ...DEFAULT_QUOTE };
  try {
    const s = JSON.parse(json);
    return { ...DEFAULT_QUOTE, ...s, extraLines: Array.isArray(s?.extraLines) ? s.extraLines : [] };
  } catch {
    return { ...DEFAULT_QUOTE };
  }
}

export function quoteNumber(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `W/${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}/${p(date.getHours())}${p(date.getMinutes())}`;
}
