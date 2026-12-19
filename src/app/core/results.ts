import { CutResult, ResultBar, ResultPiece } from './models';

export function parseResults(json: string | null): CutResult | null {
  if (!json) return null;
  try {
    const r = JSON.parse(json) as CutResult;
    return Array.isArray(r?.resultBars) ? r : null;
  } catch {
    return null;
  }
}

/** Widok "bez grupowania": każdy pręt osobno (backend zwraca identyczne pręty zgrupowane w stackCount). */
export function expandBars(bars: ResultBar[]): ResultBar[] {
  return bars.flatMap((b) => Array.from({ length: Math.max(1, b.stackCount || 1) }, () => ({ ...b, stackCount: 1 })));
}

export interface GroupedPieces {
  pieces: ResultPiece[];
  count: number;
}

/** Niezmieszczone odcinki zgrupowane po identycznym zestawie kawałków. */
export function groupRemaining(bars: ResultBar[]): GroupedPieces[] {
  const groups = new Map<string, GroupedPieces>();
  for (const bar of bars) {
    const key = JSON.stringify(bar.resultBarPieces.map((p) => p.barText));
    const g = groups.get(key);
    if (g) g.count++;
    else groups.set(key, { pieces: bar.resultBarPieces, count: 1 });
  }
  return [...groups.values()];
}

export function remainingPieceCount(bars: ResultBar[]): number {
  return bars.reduce((sum, b) => sum + b.resultBarPieces.length, 0);
}
