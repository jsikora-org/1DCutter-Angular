import { Project, defaultProject } from '../core/models';
import { SheetProject, defaultOptions, emptyPart } from '../sheet/models';

export interface Template<T> {
  name: string;
  description: string;
  build: () => T;
}

const part = (name: string, length: number, width: number, quantity: number, extra: Partial<ReturnType<typeof emptyPart>> = {}) => ({
  ...emptyPart(),
  name,
  length,
  width,
  quantity,
  ...extra,
});

/** Szablony 2D — typowe meble z płyty 18 mm (wymiary netto, okleina na krawędziach widocznych). */
export const SHEET_TEMPLATES: Template<SheetProject>[] = [
  {
    name: 'Szafka dolna 60',
    description: '600 × 720 × 560, 2 półki, plecy HDF',
    build: () => ({
      projectName: 'Szafka dolna 60',
      sheets: [
        { name: 'Płyta 18', length: 2800, width: 2070, thickness: 18, material: null, quantity: 5, price: 0 },
        { name: 'HDF 3', length: 2800, width: 2070, thickness: 3, material: null, quantity: 2, price: 0 },
      ],
      parts: [
        part('Bok', 720, 560, 2, { thickness: 18, grain: true, edgeL1: true }),
        part('Wieniec dolny', 564, 560, 1, { thickness: 18, edgeL1: true }),
        part('Trawers', 564, 100, 2, { thickness: 18 }),
        part('Półka', 562, 520, 2, { thickness: 18, edgeL1: true }),
        part('Front', 716, 596, 1, { thickness: 18, grain: true, edgeL1: true, edgeL2: true, edgeW1: true, edgeW2: true }),
        part('Plecy', 716, 596, 1, { thickness: 3 }),
      ],
      options: defaultOptions(),
      projectResults: null,
    }),
  },
  {
    name: 'Regał 80 × 200',
    description: '800 × 2000 × 300, 5 półek',
    build: () => ({
      projectName: 'Regał 80 × 200',
      sheets: [{ name: 'Płyta 18', length: 2800, width: 2070, thickness: 18, material: null, quantity: 5, price: 0 }],
      parts: [
        part('Bok', 2000, 300, 2, { grain: true, edgeL1: true, edgeW1: true }),
        part('Wieniec', 764, 300, 2, { edgeL1: true }),
        part('Półka', 762, 280, 5, { edgeL1: true }),
        part('Cokół', 764, 80, 1, { edgeL1: true }),
      ],
      options: defaultOptions(),
      projectResults: null,
    }),
  },
  {
    name: 'Szuflady (komplet 3)',
    description: 'Korpusy szuflad 500 × 150 × 450',
    build: () => ({
      projectName: 'Szuflady',
      sheets: [{ name: 'Płyta 16', length: 2800, width: 2070, thickness: 16, material: null, quantity: 3, price: 0 }],
      parts: [
        part('Bok szuflady', 450, 150, 6, { edgeL1: true }),
        part('Czoło wewn.', 468, 150, 6, { edgeL1: true }),
        part('Dno', 484, 434, 3),
      ],
      options: defaultOptions(),
      projectResults: null,
    }),
  },
];

/** Szablony 1D — pręty/listwy/profile. */
export const BAR_TEMPLATES: Template<Project>[] = [
  {
    name: 'Rama 1200 × 800',
    description: 'Profil 6000 mm, 2 ramy',
    build: () => ({
      ...defaultProject(),
      projectName: 'Rama 1200 × 800',
      stockList: [{ stockLength: 6000, stockPcs: 4, stockPrice: 0 }],
      cutList: [
        { cutLength: 1200, cutPcs: 4 },
        { cutLength: 800, cutPcs: 4 },
      ],
    }),
  },
  {
    name: 'Regał z kątowników',
    description: 'Słupki 1800, poprzeczki 900 i 400',
    build: () => ({
      ...defaultProject(),
      projectName: 'Regał z kątowników',
      stockList: [{ stockLength: 3000, stockPcs: 12, stockPrice: 0 }],
      cutList: [
        { cutLength: 1800, cutPcs: 4 },
        { cutLength: 900, cutPcs: 10 },
        { cutLength: 400, cutPcs: 10 },
      ],
    }),
  },
];
