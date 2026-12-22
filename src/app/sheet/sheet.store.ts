import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../core/api';
import { AuthService } from '../core/auth.service';
import { ProjectStore } from '../core/project.store';
import { EXPORT_HEADER_2D, ImportedRow, downloadText, safeFileName, toCsv } from '../shared/csv';
import { formatShape, shapeOf } from '../shared/shape';
import { History } from '../shared/history';
import { SaveRegistry } from '../shared/save-registry';
import { WorkshopProgress, parseProgress } from '../workshop/progress';
import { InventoryStore, Offcut } from '../inventory/inventory.store';
import { UnitService } from '../core/units';
import {
  ANON_MAX_PARTS,
  ANON_MAX_SHEETS,
  MAX_SHEET_PROJECTS,
  Options2D,
  Part,
  Sheet,
  SheetProject,
  defaultOptions,
  defaultSheetProject,
  emptyPart,
  label2D,
  metrics2D,
} from './models';
import { SheetApi, normalizeSheetProject, parseResult2D } from './sheet-api';
import { HistoryEntry, newEntryId, parseHistory, pushHistory, removeHistory } from '../shared/calc-history';
import { t } from '../core/i18n';

const OFFLINE_KEY = 'onedcutter-offline-sheet-project';
const SAVE_DEBOUNCE_MS = 3000;

export type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'offline';

/**
 * Stan edytowanego projektu 2D — ta sama zasada co ProjectStore (1D): jedyne źródło prawdy, zapis z debounce,
 * flush przed każdą operacją przeładowującą dane z serwera, odpowiedź zapisu nie nadpisuje lokalnych zmian.
 */
@Injectable({ providedIn: 'root' })
export class SheetStore {
  private readonly api = inject(SheetApi);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);
  private readonly oneD = inject(ProjectStore);
  private readonly inventory = inject(InventoryStore);
  private readonly units = inject(UnitService);
  private readonly undoStack = new History<SheetProject>();

  readonly project = signal<SheetProject>(defaultSheetProject());
  readonly projects = signal<SheetProject[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly calculating = signal(false);
  readonly saveState = signal<SaveState>('saved');
  /** Podświetlona pozycja formatki (najechanie na podglądzie / liście). */
  readonly highlighted = signal<number | null>(null);

  readonly loggedIn = this.auth.isLoggedIn;
  readonly results = computed(() => parseResult2D(this.project().projectResults));
  readonly canAddSheet = computed(() => this.loggedIn() || this.project().sheets.length < ANON_MAX_SHEETS);
  readonly canAddPart = computed(() => this.loggedIn() || this.project().parts.length < ANON_MAX_PARTS);
  readonly canAddProject = computed(() => this.projects().length < MAX_SHEET_PROJECTS);
  readonly validationError = computed(() => validate(this.project()));
  readonly canUndo = this.undoStack.canUndo;
  readonly canRedo = this.undoStack.canRedo;
  readonly currency = this.oneD.currency;
  readonly history = computed(() => parseHistory<SheetInputs>(this.project().resultHistory));

  private dirty = false;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private inflight: Promise<void> = Promise.resolve();

  constructor() {
    effect(() => {
      this.loggedIn();
      untracked(() => void this.load());
    });
    inject(SaveRegistry).register(() => this.flush());
    const flushNow = () => void this.flush();
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushNow());
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('online', flushNow);
  }

  // ---------- edycja ----------

  rename(name: string): void {
    this.update((p) => ({ ...p, projectName: name }));
  }

  addSheet(): void {
    if (!this.canAddSheet()) return;
    const last = this.project().sheets.at(-1);
    this.update((p) => ({
      ...p,
      sheets: [...p.sheets, last ? { ...last, name: null } : { name: null, length: 2800, width: 2070, thickness: 18, material: null, quantity: 10, price: 0 }],
    }));
  }

  updateSheet(i: number, patch: Partial<Sheet>): void {
    this.update((p) => ({ ...p, sheets: p.sheets.map((s, k) => (k === i ? { ...s, ...patch } : s)) }));
  }

  removeSheet(i: number): void {
    this.update((p) => ({ ...p, sheets: p.sheets.filter((_, k) => k !== i) }));
  }

  addPart(): void {
    if (!this.canAddPart()) return;
    const last = this.project().parts.at(-1);
    this.update((p) => ({ ...p, parts: [...p.parts, last ? { ...emptyPart(), thickness: last.thickness, material: last.material } : emptyPart()] }));
  }

  updatePart(i: number, patch: Partial<Part>): void {
    this.update((p) => ({ ...p, parts: p.parts.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));
  }

  toggleEdge(i: number, edge: 'edgeL1' | 'edgeL2' | 'edgeW1' | 'edgeW2'): void {
    this.update((p) => ({ ...p, parts: p.parts.map((x, k) => (k === i ? { ...x, [edge]: !x[edge] } : x)) }));
  }

  removePart(i: number): void {
    this.update((p) => ({ ...p, parts: p.parts.filter((_, k) => k !== i) }));
  }

  duplicatePart(i: number): void {
    if (!this.canAddPart()) return;
    this.update((p) => ({ ...p, parts: [...p.parts.slice(0, i + 1), { ...p.parts[i] }, ...p.parts.slice(i + 1)] }));
  }

  updateOptions(patch: Partial<Options2D>): void {
    this.update((p) => ({ ...p, options: { ...p.options, ...patch } }));
  }

  importParts(rows: ImportedRow[], replace: boolean): number {
    const incoming: Part[] = rows.map((r) => ({
      ...emptyPart(),
      name: r.name,
      length: r.length,
      width: r.width,
      thickness: r.thickness,
      material: r.material,
      quantity: r.quantity,
      grain: r.grain,
      ...(r.outline ? { outline: r.outline } : {}),
    }));
    let added = 0;
    this.update((p) => {
      const base = replace ? [] : p.parts;
      const room = this.loggedIn() ? incoming.length : Math.max(0, ANON_MAX_PARTS - base.length);
      const take = incoming.slice(0, room);
      added = take.length;
      return { ...p, parts: [...base, ...take] };
    });
    if (added < incoming.length) this.toast(t('Bez konta: wczytano {0} z {1} pozycji (limit {2}).', added, incoming.length, ANON_MAX_PARTS));
    return added;
  }

  exportParts(): void {
    const p = this.project();
    const rows = p.parts.map((x) => [x.name, x.length, x.width, x.thickness, x.quantity, x.material, x.grain, formatShape(shapeOf(x))]);
    downloadText(`formatki-${safeFileName(p.projectName)}.csv`, toCsv(EXPORT_HEADER_2D, rows));
  }

  restoreHistory(id: string): void {
    const e = this.history().find((x) => x.id === id);
    if (e) this.update((p) => ({ ...p, ...e.inputs, projectResults: e.result, workshopProgress: null }));
  }

  removeHistory(id: string): void {
    this.update((p) => ({ ...p, resultHistory: removeHistory(p.resultHistory, id) }), false);
  }

  offcutProposals(): Offcut[] {
    const r = this.results();
    if (!r) return [];
    const out: Offcut[] = [];
    for (const l of r.sheets) {
      const meta = r.sheetMeta?.[l.stockIndex];
      for (const o of l.offcuts.filter((x) => x.usable)) {
        const length = Math.floor(Math.max(o.length, o.width));
        const width = Math.floor(Math.min(o.length, o.width));
        const same = out.find((x) => x.length === length && x.width === width && x.material === (meta?.material ?? null) && x.thickness === (meta?.thickness ?? null));
        if (same) same.quantity += l.count;
        else out.push({ kind: '2D', name: null, length, width, thickness: meta?.thickness ?? null, material: meta?.material ?? null, quantity: l.count, note: null, sourceProject: this.project().projectName });
      }
    }
    return out;
  }

  markSettled(): void {
    const r = this.results();
    if (r) this.update((p) => ({ ...p, projectResults: JSON.stringify({ ...r, inventorySettled: true }) }), false);
  }

  /** Link tylko do odczytu (zalogowany, zapisany projekt). */
  async share(): Promise<string | null> {
    const id = this.project().id;
    if (!id) return null;
    try {
      await this.flush();
      const token = await firstValueFrom(this.api.share(id));
      this.project.update((p) => ({ ...p, shareToken: token }));
      return token;
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się utworzyć linku.'));
      return null;
    }
  }

  async unshare(): Promise<boolean> {
    const id = this.project().id;
    if (!id) return false;
    try {
      await firstValueFrom(this.api.unshare(id));
      this.project.update((p) => ({ ...p, shareToken: null }));
      return true;
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się wyłączyć linku.'));
      return false;
    }
  }

  readonly progress = computed(() => parseProgress(this.project().workshopProgress));

  /** Tryb warsztatowy: zmiana postępu (bez historii cofania; zapis jak każda zmiana, także offline). */
  updateProgress(fn: (p: WorkshopProgress) => WorkshopProgress): void {
    this.update((p) => ({ ...p, workshopProgress: JSON.stringify(fn(parseProgress(p.workshopProgress))) }), false);
  }

  undo(): void {
    const prev = this.undoStack.undo(this.project());
    if (prev) this.update(() => prev, false);
  }

  redo(): void {
    const next = this.undoStack.redo(this.project());
    if (next) this.update(() => next, false);
  }

  // ---------- liczenie ----------

  async calculate(): Promise<void> {
    const problem = this.validationError();
    if (problem) {
      this.toast(problem);
      return;
    }
    this.calculating.set(true);
    try {
      const input = this.project();
      let inv: Offcut[] = [];
      if (this.loggedIn() && this.inventory.use['2D']()) {
        await this.inventory.ensure('2D');
        inv = this.inventory.items['2D']();
      }
      const sheets: Sheet[] = [
        ...inv.map((o) => ({
          name: o.name ?? 'Resztka',
          length: o.length,
          width: o.width,
          thickness: o.thickness,
          material: o.material,
          quantity: o.quantity,
          price: 0,
          offcut: true,
        })),
        ...input.sheets,
      ];
      const result = await firstValueFrom(this.api.calculate({ ...input, sheets }, this.loggedIn()));
      result.sheetMeta = sheets.map((s) => ({ thickness: s.thickness, material: s.material }));
      if (inv.length) {
        result.inventoryUsage = inv
          .map((o, i) => ({
            id: o.id!,
            quantity: result.stock[i]?.used ?? 0,
            label: `${o.name ?? 'Resztka'} ${this.units.format(o.length, true)} × ${this.units.format(o.width)}`,
          }))
          .filter((u) => u.quantity > 0);
      }
      const json = JSON.stringify(result);
      const entry: HistoryEntry<SheetInputs> = {
        id: newEntryId(),
        at: Date.now(),
        label: label2D(input),
        metrics: metrics2D(result),
        inputs: { sheets: input.sheets, parts: input.parts, options: input.options },
        result: json,
      };
      this.update((p) => ({ ...p, projectResults: json, resultHistory: pushHistory(p.resultHistory, entry), workshopProgress: null }), false);
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się policzyć rozkroju.'));
    } finally {
      this.calculating.set(false);
    }
  }

  // ---------- projekty ----------

  async switchTo(id: number): Promise<void> {
    if (id === this.project().id) return;
    await this.serverOp(async () => this.applyList(await firstValueFrom(this.api.activate(id))));
  }

  async addProject(source?: SheetProject): Promise<void> {
    await this.serverOp(async () => {
      await firstValueFrom(this.api.create(source));
      this.applyList(await firstValueFrom(this.api.list()));
    });
  }

  async duplicate(): Promise<void> {
    const p = this.project();
    await this.addProject({ ...p, projectName: `${p.projectName} ${t('(kopia)')}` });
  }

  async fromTemplate(template: SheetProject): Promise<void> {
    const user = this.oneD.user();
    const withDefaults: SheetProject = {
      ...template,
      options: { ...template.options, kerf: user?.defaultKerf ?? template.options.kerf, trim: user?.defaultTrim ?? template.options.trim },
    };
    if (this.loggedIn()) await this.addProject(withDefaults);
    else this.update(() => ({ ...withDefaults, id: undefined }));
  }

  async removeProject(id: number): Promise<void> {
    await this.serverOp(async () => {
      await firstValueFrom(this.api.remove(id));
      this.applyList(await firstValueFrom(this.api.list()));
    });
  }

  flush(): Promise<void> {
    clearTimeout(this.saveTimer);
    if (!this.dirty || !this.loggedIn()) return this.inflight;
    if (!navigator.onLine) {
      // bez sieci: zmiany czekają (dirty), wyślemy je po zdarzeniu 'online'
      this.saveState.set('offline');
      return this.inflight;
    }
    this.dirty = false;
    const snapshot = this.project();
    this.saveState.set('saving');
    this.inflight = this.inflight
      .then(() => firstValueFrom(this.api.save(snapshot)))
      .then(() => {
        if (!this.dirty) this.saveState.set('saved');
        this.projects.update((list) => list.map((p) => (p.id === snapshot.id ? { ...snapshot } : p)));
      })
      .catch((e) => {
        this.saveState.set('error');
        this.toast(errorMessage(e, 'Nie udało się zapisać projektu.'));
      });
    return this.inflight;
  }

  // ---------- wewnętrzne ----------

  private update(fn: (p: SheetProject) => SheetProject, record = true): void {
    if (record) this.undoStack.record(this.project());
    this.project.update(fn);
    if (!this.loggedIn()) {
      try {
        localStorage.setItem(OFFLINE_KEY, JSON.stringify(this.project()));
      } catch {
        // pełny localStorage (duży wynik) — projekt zostaje w pamięci
      }
      return;
    }
    this.dirty = true;
    this.saveState.set('pending');
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), SAVE_DEBOUNCE_MS);
  }

  private async load(): Promise<void> {
    clearTimeout(this.saveTimer);
    this.dirty = false;
    this.saveState.set('saved');
    this.loading.set(true);
    this.undoStack.reset();
    try {
      if (this.loggedIn()) {
        this.applyList(await firstValueFrom(this.api.list()));
      } else {
        this.projects.set([]);
        this.project.set(readOffline());
      }
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się wczytać projektu 2D.'));
    } finally {
      this.loading.set(false);
    }
  }

  private applyList(list: { activeProjectId: number; projects: SheetProject[] }): void {
    const active = list.projects.find((p) => p.id === list.activeProjectId) ?? list.projects[0];
    if (active?.id !== this.project().id) this.undoStack.reset();
    this.projects.set(list.projects);
    if (active) this.project.set(active);
  }

  private async serverOp(op: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await this.flush();
      await op();
    } catch (e) {
      this.toast(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  private toast(message: string): void {
    this.snack.open(t(message), t('OK'), { duration: 5000 });
  }
}

function readOffline(): SheetProject {
  try {
    const stored = localStorage.getItem(OFFLINE_KEY);
    if (stored) return { ...normalizeSheetProject(JSON.parse(stored)), id: undefined };
  } catch {
    // uszkodzony wpis
  }
  return { ...defaultSheetProject(), options: defaultOptions() };
}

export function validate(p: SheetProject): string | null {
  if (p.sheets.length === 0) return 'Dodaj przynajmniej jedną płytę.';
  if (p.parts.length === 0) return 'Dodaj przynajmniej jedną formatkę.';
  const pos = (v: number | null) => v !== null && v > 0;
  if (p.sheets.some((s) => !pos(s.length) || !pos(s.width))) return 'Wymiary płyt muszą być większe od zera.';
  if (p.sheets.some((s) => s.quantity !== null && s.quantity < 0)) return 'Ilość płyt nie może być ujemna.';
  if (p.parts.some((x) => !pos(x.length) || !pos(x.width))) return 'Wymiary formatek muszą być większe od zera.';
  if (p.parts.some((x) => !pos(x.quantity) || !Number.isInteger(x.quantity))) return 'Ilość formatek musi być liczbą całkowitą > 0.';
  const o = p.options;
  if ((o.kerf ?? 0) < 0 || (o.kerf ?? 0) > 50) return 'Rzaz: 0–50 mm.';
  if ((o.trim ?? 0) < 0 || (o.trim ?? 0) > 200) return 'Obrzeże: 0–200 mm.';
  return null;
}

export type SheetInputs = Pick<SheetProject, 'sheets' | 'parts' | 'options'>;
