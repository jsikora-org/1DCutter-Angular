/** Kształty danych z API (backend trzyma długości/ilości jako stringi — normalizujemy do liczb w api.ts). */

export interface CutUnit {
  cutLength: number | null;
  cutPcs: number | null;
  /** Cięcie pod kątem na końcach [°], 0/null = proste. */
  angleLeft?: number | null;
  angleRight?: number | null;
}

export interface StockUnit {
  stockLength: number | null;
  stockPcs: number | null;
  stockPrice: number | null;
  /** Resztka z magazynu (tylko w żądaniu liczenia). */
  fromInventory?: boolean;
}

export type AlgorithmId = 'FIRST_FIT' | 'BEST_FIT' | 'MIN_WASTE' | 'MIN_PATTERNS' | 'LEGACY';

export interface AlgorithmInfo {
  id: AlgorithmId;
  label: string;
  description: string;
  loggedOnly: boolean;
  /** Niewidoczne na liście (zostają dla starych projektów). */
  hidden?: boolean;
}

/** Musi się zgadzać z enumem Algorithm w backendzie. */
export const ALGORITHMS: readonly AlgorithmInfo[] = [
  { id: 'FIRST_FIT', label: 'Szybki (First Fit)', description: 'Od najdłuższych, każdy odcinek na pierwszy pręt, na który wejdzie.', loggedOnly: false },
  { id: 'BEST_FIT', label: 'Best Fit', description: 'Każdy odcinek tam, gdzie zostanie najmniej miejsca; dobiera długość surowca.', loggedOnly: false, hidden: true },
  { id: 'MIN_WASTE', label: 'Minimalny odpad', description: 'Optymalizacja (programowanie liniowe). Najmniej materiału, a przy cenach najniższy koszt.', loggedOnly: true },
  { id: 'MIN_PATTERNS', label: 'Najmniej rozkrojów', description: 'Mało różnych wzorów cięcia (mniej przestawiania), odpad blisko minimum.', loggedOnly: true },
  { id: 'LEGACY', label: 'Historyczny (iteracyjny)', description: 'Pierwszy autorski algorytm: losowe zamiany kolejności + First Fit.', loggedOnly: true, hidden: true },
];

export interface CutOptions {
  algorithm: AlgorithmId;
  /** MIN_PATTERNS: dopuszczalny dodatkowy materiał względem minimum [%]. */
  optionWasteTolerance: number;
  /** Resztki krótsze niż to = odpad, dłuższe = użyteczne (do magazynu). 0 = bez podziału. */
  optionMinOffcut: number;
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
  /** Historia obliczeń (JSON, shared/calc-history). */
  resultHistory?: string | null;
  /** Tryb warsztatowy: odhaczone elementy (JSON). */
  workshopProgress?: string | null;
  shareToken?: string | null;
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
  defaultKerf: number | null;
  defaultTrim: number | null;
  currency: string | null;
  unit: string | null;
  companyName: string | null;
  companyDetails: string | null;
  quoteSettings: string | null;
  hasLogo: boolean;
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
  algorithm?: AlgorithmId;
  patternCount?: number;
  /** Dolna granica z LP (materiał albo koszt — lowerBoundKind). */
  lowerBound?: number | null;
  lowerBoundKind?: 'material' | 'cost' | null;
  provenOptimal?: boolean | null;
  /** Zużyte resztki z magazynu (wyliczone przy liczeniu) i czy cięcie rozliczono z magazynem. */
  inventoryUsage?: { id: number; quantity: number; label: string }[];
  inventorySettled?: boolean;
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
    cutOptions: {
      algorithm: 'MIN_WASTE',
      optionWasteTolerance: 5,
      optionMinOffcut: 0,
      optionStackResult: false,
      optionSzrank: 0,
      optionPrice: false,
      optionAlgo: false,
      optionIterations: 1000,
    },
  };
}
