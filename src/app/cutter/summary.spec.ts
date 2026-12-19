import { CutResult, defaultProject } from '../core/models';
import { expandBars, groupRemaining } from '../core/results';
import { cutPlan, pieceRows, stockRows, totals } from './summary';

const bar = (pieces: number[], stackCount: number, onStockLength = 1000, freeSpaceOnStock = 0) => ({
  resultBarPieces: pieces.map((p) => ({ barText: `${p}.0`, barWidthProc: String((p / onStockLength) * 100) })),
  stackCount,
  onStockLength,
  freeSpaceOnStock,
});

const result: CutResult = {
  resultBars: [bar([400, 300, 290], 2, 1000, 4), bar([600], 1, 1000, 398)],
  resultRemainingPieces: [bar([1500], 1), bar([1500], 1)],
  resultWaste: 0,
  resultUsed: 3000,
  resultWasteProcent: 0,
  resultUsedProcent: 0,
  resultCutCount: 7,
  resultCostOveral: 0,
  resultNeededStock: { '1000.0': 3 },
};

describe('zestawienia 1D', () => {
  it('bilans materiału: odcinki + rzaz + resztki = materiał', () => {
    const t = totals(result, 2, 300);
    expect(t.net).toBe(2 * 990 + 600);
    expect(t.pieces).toBe(7);
    expect(t.kerfLoss).toBe(14);
    expect(t.net + t.kerfLoss + t.offcuts).toBeCloseTo(3000);
    expect(t.usableCount).toBe(1); // tylko pręt z resztką 398 ≥ 300
  });

  it('wycięte i brakujące odcinki per długość', () => {
    const project = { ...defaultProject(), cutList: [{ cutLength: 400, cutPcs: 2 }, { cutLength: 1500, cutPcs: 2 }] };
    const rows = pieceRows(result, project);
    expect(rows.find((r) => r.length === 400)).toMatchObject({ ordered: 2, cut: 2, missing: 0 });
    expect(rows.find((r) => r.length === 1500)).toMatchObject({ ordered: 2, cut: 0, missing: 2 });
  });

  it('zużycie surowca i lista cięć z krotnością', () => {
    const project = { ...defaultProject(), stockList: [{ stockLength: 1000, stockPcs: 5, stockPrice: 0 }] };
    expect(stockRows(result, project)).toEqual([{ length: 1000, used: 3, available: 5, price: 0 }]);
    const plan = cutPlan(result, 2);
    expect(plan[0]).toMatchObject({ times: 2, layout: [{ length: 400, count: 1 }, { length: 300, count: 1 }, { length: 290, count: 1 }] });
  });

  it('rozwija zgrupowane pręty i grupuje niezmieszczone', () => {
    expect(expandBars(result.resultBars)).toHaveLength(3);
    expect(groupRemaining(result.resultRemainingPieces)).toEqual([{ pieces: result.resultRemainingPieces[0].resultBarPieces, count: 2 }]);
  });
});
