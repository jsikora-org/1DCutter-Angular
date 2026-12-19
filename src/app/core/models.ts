/** Kształty danych z API (backend trzyma długości/ilości jako stringi — normalizujemy do liczb w api.ts). */

export interface CutUnit {
  cutLength: number | null;
  cutPcs: number | null;
}

export interface StockUnit {
  stockLength: number | null;
  stockPcs: number | null;
  stockPrice: number | null;
}

export interface CutOptions {
  optionStackResult: boolean;
  /** Szerokość rzazu (piły). */
  optionSzrank: number | null;
  optionPrice: boolean;
  optionAlgo: boolean;
  optionIterations: number;
}

export interface Project {
  id?: number;
  projectName: string;
  projectCreated?: string;
  projectModified?: string;
  /** Ostatni wynik jako JSON (CutResult) albo null. */
  projectResults: string | null;
  cutList: CutUnit[];
  stockList: StockUnit[];
  cutOptions: CutOptions;
}

export interface User {
  uuid: string;
  username: string;
  email: string;
  phone: string | null;
  website: string | null;
  activeProjectId: number;
  activeProjectModel: Project;
  savedProjectModels: Project[];
}

export interface ResultPiece {
  barWidthProc: string;
  barText: string;
}

export interface ResultBar {
  resultBarPieces: ResultPiece[];
  stackCount: number;
  onStockLength: number;
  freeSpaceOnStock: number;
}

export interface CutResult {
  resultBars: ResultBar[];
  resultRemainingPieces: ResultBar[];
  resultWaste: number;
  resultUsed: number;
  resultWasteProcent: number;
  resultUsedProcent: number;
  resultCutCount: number;
  resultCostOveral: number;
  /** długość surowca -> ilość sztuk */
  resultNeededStock: Record<string, number>;
}

export const MAX_PROJECTS = 5;
export const ANON_MAX_STOCK = 1;
export const ANON_MAX_CUTS = 4;

export function defaultProject(): Project {
  return {
    projectName: 'Mój projekt',
    projectResults: null,
    cutList: [
      { cutLength: 225, cutPcs: 5 },
      { cutLength: 260, cutPcs: 5 },
    ],
    stockList: [{ stockLength: 1000, stockPcs: 10, stockPrice: 0 }],
    cutOptions: { optionStackResult: false, optionSzrank: 0, optionPrice: false, optionAlgo: false, optionIterations: 1000 },
  };
}
