import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from './api';
import { AuthService } from './auth.service';
import {
  ANON_MAX_CUTS,
  ANON_MAX_STOCK,
  CutOptions,
  CutUnit,
  MAX_PROJECTS,
  Project,
  StockUnit,
  User,
  defaultProject,
} from './models';
import { parseResults } from './results';
import { UnitService, isUnit } from './units';
import { History } from '../shared/history';
import { SaveRegistry } from '../shared/save-registry';
import { WorkshopProgress, parseProgress } from '../workshop/progress';
import { EXPORT_HEADER_1D, ImportedRow, downloadText, safeFileName, toCsv } from '../shared/csv';
import { HistoryEntry, newEntryId, parseHistory, pushHistory, removeHistory } from '../shared/calc-history';
import { label1D, metrics1D, times } from '../cutter/summary';
import { InventoryStore, Offcut, usage1D } from '../inventory/inventory.store';
import { t } from './i18n';

const OFFLINE_KEY = 'onedcutter-offline-project';
const SAVE_DEBOUNCE_MS = 3000;

export type SaveState = 'saved' | 'pending' | 'saving' | 'error' | 'offline';

/**
 * Jedyne źródło prawdy o edytowanym projekcie (zalogowany: projekt z serwera, anonimowy: localStorage).
 *
 * Przyczyny starych bugów "zmiany wracają do domyślnych", które ten serwis zastępuje:
 * - opcje i formularz edytowały dwa RÓŻNE obiekty (komponenty wstrzykiwane jako osobne instancje),
 * - opcje zapisywały się na nieistniejący endpoint,
 * - każde otwarcie dialogu/logowanie pobierało użytkownika na nowo i nadpisywało niezapisane zmiany.
 * Tutaj: każda zmiana idzie przez update(), zapis jest z debounce, a każda operacja, po której
 * przeładowujemy dane z serwera, najpierw czeka na zapis (flush()). Odpowiedź z zapisu NIE nadpisuje
 * lokalnego stanu, więc to, co użytkownik wpisał w trakcie zapisu, nie znika.
 */
@Injectable({ providedIn: 'root' })
export class ProjectStore {
  private readonly api = inject(Api);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);
  private readonly undoStack = new History<Project>();
  private readonly units = inject(UnitService);
  private readonly inventory = inject(InventoryStore);

  readonly project = signal<Project>(defaultProject());
  readonly user = signal<User | null>(null);
  readonly projects = signal<Project[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly calculating = signal(false);
  readonly saveState = signal<SaveState>('saved');

  readonly loggedIn = this.auth.isLoggedIn;
  readonly results = computed(() => parseResults(this.project().projectResults));
  readonly canAddStock = computed(() => this.loggedIn() || this.project().stockList.length < ANON_MAX_STOCK);
  readonly canAddCut = computed(() => this.loggedIn() || this.project().cutList.length < ANON_MAX_CUTS);
  readonly canAddProject = computed(() => this.projects().length < MAX_PROJECTS);
  /** Pierwszy problem z danymi wejściowymi albo null. */
  readonly validationError = computed(() => validate(this.project()));
  readonly canUndo = this.undoStack.canUndo;
  readonly canRedo = this.undoStack.canRedo;
  readonly currency = computed(() => this.user()?.currency ?? 'zł');
  readonly history = computed(() => parseHistory<ProjectInputs>(this.project().resultHistory));

  private dirty = false;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private inflight: Promise<void> = Promise.resolve();

  constructor() {
    // Zalogowanie/wylogowanie = wczytanie właściwego projektu (serwer albo localStorage).
    effect(() => {
      this.loggedIn();
      untracked(() => void this.load());
    });
    inject(SaveRegistry).register(() => this.flush());
    // zmiana jednostki przez użytkownika -> zapis w profilu (po zalogowaniu)
    effect(() => {
      if (this.units.changed() === 0) return;
      const unit = this.units.unit();
      untracked(() => {
        if (this.loggedIn()) this.api.updateUser({ unit }).subscribe({ next: (u) => this.user.set(u), error: () => undefined });
      });
    });
    // Dłuższy debounce = większe okno na niezapisane zmiany; przy zamknięciu/ukryciu karty zapisujemy od razu.
    const flushNow = () => void this.flush();
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushNow());
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('online', flushNow);
  }

  // ---------- edycja ----------

  rename(name: string): void {
    this.update((p) => ({ ...p, projectName: name }));
  }

  addStock(): void {
    if (!this.canAddStock()) return;
    this.update((p) => ({ ...p, stockList: [...p.stockList, { stockLength: 1000, stockPcs: 1, stockPrice: 0 }] }));
  }

  updateStock(index: number, patch: Partial<StockUnit>): void {
    this.update((p) => ({ ...p, stockList: p.stockList.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));
  }

  removeStock(index: number): void {
    this.update((p) => ({ ...p, stockList: p.stockList.filter((_, i) => i !== index) }));
  }

  addCut(): void {
    if (!this.canAddCut()) return;
    this.update((p) => ({ ...p, cutList: [...p.cutList, { cutLength: 100, cutPcs: 1 }] }));
  }

  updateCut(index: number, patch: Partial<CutUnit>): void {
    this.update((p) => ({ ...p, cutList: p.cutList.map((c, i) => (i === index ? { ...c, ...patch } : c)) }));
  }

  removeCut(index: number): void {
    this.update((p) => ({ ...p, cutList: p.cutList.filter((_, i) => i !== index) }));
  }

  updateOptions(patch: Partial<CutOptions>): void {
    // optionAlgo zostaje dla zgodności ze starymi projektami (backend: brak algorithm -> optionAlgo)
    const compat = patch.algorithm ? { optionAlgo: patch.algorithm === 'LEGACY' } : {};
    this.update((p) => ({ ...p, cutOptions: { ...p.cutOptions, ...patch, ...compat } }));
  }

  /** Import odcinków (CSV/wklejka). Bez konta obcinamy do limitu. */
  importCuts(rows: ImportedRow[], replace: boolean): number {
    const incoming = rows.map((r) => ({ cutLength: r.length, cutPcs: r.quantity }));
    let added = 0;
    this.update((p) => {
      const base = replace ? [] : p.cutList;
      const room = this.loggedIn() ? incoming.length : Math.max(0, ANON_MAX_CUTS - base.length);
      const take = incoming.slice(0, room);
      added = take.length;
      return { ...p, cutList: [...base, ...take] };
    });
    if (added < incoming.length) this.toast(t('Bez konta: wczytano {0} z {1} pozycji (limit {2}).', added, incoming.length, ANON_MAX_CUTS));
    return added;
  }

  exportCuts(): void {
    const p = this.project();
    const csv = toCsv(EXPORT_HEADER_1D, p.cutList.map((c) => [null, c.cutLength, c.cutPcs]));
    downloadText(`odcinki-${safeFileName(p.projectName)}.csv`, csv);
  }

  /** Przywraca wariant z historii (dane wejściowe + wynik); da się cofnąć. */
  restoreHistory(id: string): void {
    const e = this.history().find((x) => x.id === id);
    if (e) this.update((p) => ({ ...p, ...e.inputs, projectResults: e.result, workshopProgress: null }));
  }

  removeHistory(id: string): void {
    this.update((p) => ({ ...p, resultHistory: removeHistory(p.resultHistory, id) }), false);
  }

  /** Propozycje nowych resztek z bieżącego wyniku (≥ minimalnej resztki). */
  offcutProposals(): Offcut[] {
    const r = this.results();
    const min = this.project().cutOptions.optionMinOffcut ?? 0;
    if (!r || min <= 0) return [];
    const byLength = new Map<number, number>();
    for (const b of r.resultBars) {
      const free = Math.floor(b.freeSpaceOnStock * 10) / 10;
      if (free >= min) byLength.set(free, (byLength.get(free) ?? 0) + times(b));
    }
    return [...byLength.entries()].map(([length, quantity]) => ({
      kind: '1D' as const,
      name: null,
      length,
      width: null,
      thickness: null,
      material: null,
      quantity,
      note: null,
      sourceProject: this.project().projectName,
    }));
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
      if (this.loggedIn() && this.inventory.use['1D']()) {
        await this.inventory.ensure('1D');
        inv = this.inventory.items['1D']();
      }
      const request: Project = inv.length
        ? {
            ...input,
            stockList: [
              ...inv.map((o) => ({ stockLength: o.length, stockPcs: o.quantity, stockPrice: 0, fromInventory: true })),
              ...input.stockList,
            ],
          }
        : input;
      const result = await firstValueFrom(this.api.calculate(request, this.loggedIn()));
      if (inv.length) {
        const bars = new Map<number, number>();
        for (const b of result.resultBars) bars.set(b.onStockLength, (bars.get(b.onStockLength) ?? 0) + times(b));
        result.inventoryUsage = usage1D(inv, bars).map((u) => {
          const o = inv.find((x) => x.id === u.id)!;
          return { ...u, label: `${o.name ? o.name + ' ' : ''}${this.units.format(o.length)}` };
        });
      }
      const json = JSON.stringify(result);
      const entry: HistoryEntry<ProjectInputs> = {
        id: newEntryId(),
        at: Date.now(),
        label: label1D(input, result),
        metrics: metrics1D(result),
        inputs: { cutList: input.cutList, stockList: input.stockList, cutOptions: input.cutOptions },
        result: json,
      };
      this.update((p) => ({ ...p, projectResults: json, resultHistory: pushHistory(p.resultHistory, entry), workshopProgress: null }), false);
    } catch (e) {
      this.toast(errorMessage(e, 'Nie udało się policzyć rozkroju.'));
    } finally {
      this.calculating.set(false);
    }
  }

  // ---------- projekty (zalogowany) ----------

  async switchTo(projectId: number): Promise<void> {
    if (projectId === this.project().id) return;
    await this.serverOp(async () => this.applyUser(await firstValueFrom(this.api.updateUser({ activeProjectId: projectId }))));
  }

  /** source: kopia bieżącego albo szablon; bez — projekt domyślny. */
  async addProject(source?: Project): Promise<void> {
    await this.serverOp(async () => {
      await firstValueFrom(this.api.addProject(source));
      this.applyUser(await firstValueFrom(this.api.me()));
    });
  }

  async duplicate(): Promise<void> {
    const p = this.project();
    await this.addProject({ ...p, projectName: `${p.projectName} ${t('(kopia)')}` });
  }

  /** Bez konta szablon po prostu zastępuje projekt w przeglądarce. */
  async fromTemplate(template: Project): Promise<void> {
    if (this.loggedIn()) {
      await this.addProject(template);
    } else {
      this.update(() => ({ ...template, id: undefined }));
    }
  }

  async removeProject(projectId: number): Promise<void> {
    await this.serverOp(async () => {
      await firstValueFrom(this.api.removeProject(projectId));
      this.applyUser(await firstValueFrom(this.api.me()));
    });
  }

  async updateProfile(phone: string, website: string): Promise<boolean> {
    try {
      const u = await firstValueFrom(this.api.updateUser({ phone, website }));
      this.user.set(u);
      return true;
    } catch (e) {
      this.toast(errorMessage(e));
      return false;
    }
  }

  /** Wymusza zapis oczekujących zmian (przed przełączeniem projektu, wylogowaniem itp.). */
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
      .then(() => firstValueFrom(this.api.saveProject(snapshot)))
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

  private update(fn: (p: Project) => Project, record = true): void {
    if (record) this.undoStack.record(this.project());
    this.project.update(fn);
    if (!this.loggedIn()) {
      localStorage.setItem(OFFLINE_KEY, JSON.stringify(this.project()));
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
    try {
      if (this.loggedIn()) {
        this.applyUser(await firstValueFrom(this.api.me()));
      } else {
        this.user.set(null);
        this.projects.set([]);
        this.project.set(readOffline());
        this.undoStack.reset();
      }
    } catch (e) {
      // 401 obsługuje interceptor (wylogowanie -> ponowne load() w trybie anonimowym)
      this.toast(errorMessage(e, 'Nie udało się wczytać projektu.'));
    } finally {
      this.loading.set(false);
    }
  }

  private applyUser(u: User): void {
    if (u.activeProjectModel.id !== this.project().id) this.undoStack.reset();
    if (isUnit(u.unit) && u.unit !== this.units.unit()) this.units.set(u.unit, false);
    this.user.set(u);
    this.projects.set(u.savedProjectModels);
    this.project.set(u.activeProjectModel);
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

function readOffline(): Project {
  try {
    const stored = localStorage.getItem(OFFLINE_KEY);
    if (stored) {
      const p = JSON.parse(stored) as Project;
      if (Array.isArray(p.cutList) && Array.isArray(p.stockList) && p.cutOptions) {
        return { ...defaultProject(), ...p, id: undefined };
      }
    }
  } catch {
    // uszkodzony wpis — start od domyślnego
  }
  return defaultProject();
}

function validate(p: Project): string | null {
  if (p.stockList.length === 0) return 'Dodaj przynajmniej jeden surowiec.';
  if (p.cutList.length === 0) return 'Dodaj przynajmniej jeden odcinek do cięcia.';
  const positive = (v: number | null) => v !== null && v > 0;
  if (p.stockList.some((s) => !positive(s.stockLength) || !positive(s.stockPcs))) {
    return 'Długość i ilość surowca muszą być większe od zera.';
  }
  if (p.cutList.some((c) => !positive(c.cutLength) || !positive(c.cutPcs))) {
    return 'Długość i ilość odcinków muszą być większe od zera.';
  }
  if ((p.cutOptions.optionSzrank ?? 0) < 0) return 'Szerokość rzazu nie może być ujemna.';
  return null;
}

export type ProjectInputs = Pick<Project, 'cutList' | 'stockList' | 'cutOptions'>;
