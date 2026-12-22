import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API, num } from '../core/api';
import { normalizeOutline } from '../shared/shape';
import { FirstCut, Part, Result2D, Sheet, SheetProject, defaultOptions } from './models';

export interface SheetProjectList {
  activeProjectId: number;
  projects: SheetProject[];
}

@Injectable({ providedIn: 'root' })
export class SheetApi {
  private readonly http = inject(HttpClient);

  list(): Observable<SheetProjectList> {
    return this.http
      .get<SheetProjectList>(`${API}/user/sheet-projects`)
      .pipe(map((l) => ({ ...l, projects: l.projects.map(normalizeSheetProject) })));
  }

  create(source?: SheetProject): Observable<SheetProject> {
    const body = source ? { ...source, id: undefined } : null;
    return this.http.post<SheetProject>(`${API}/user/sheet-projects`, body).pipe(map(normalizeSheetProject));
  }

  save(project: SheetProject): Observable<unknown> {
    return this.http.patch(`${API}/user/sheet-projects/${project.id}`, project);
  }

  activate(id: number): Observable<SheetProjectList> {
    return this.http
      .put<SheetProjectList>(`${API}/user/sheet-projects/active`, { id })
      .pipe(map((l) => ({ ...l, projects: l.projects.map(normalizeSheetProject) })));
  }

  share(id: number): Observable<string> {
    return this.http.post<{ token: string }>(`${API}/user/sheet-projects/${id}/share`, null).pipe(map((r) => r.token));
  }

  unshare(id: number): Observable<unknown> {
    return this.http.delete(`${API}/user/sheet-projects/${id}/share`);
  }

  remove(id: number): Observable<unknown> {
    return this.http.delete(`${API}/user/sheet-projects/${id}`);
  }

  calculate(project: SheetProject, loggedIn: boolean): Observable<Result2D> {
    const body = { sheets: project.sheets, parts: project.parts, options: project.options };
    return this.http.post<Result2D>(`${API}/${loggedIn ? 'cut2d' : 'cut2dfree'}`, body);
  }
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

export function normalizeSheetProject(p: Partial<SheetProject>): SheetProject {
  const o = (p.options ?? {}) as Partial<SheetProject['options']>;
  const d = defaultOptions();
  return {
    id: p.id,
    projectName: p.projectName ?? 'Projekt 2D',
    projectCreated: p.projectCreated,
    projectModified: p.projectModified,
    projectResults: p.projectResults ?? null,
    resultHistory: p.resultHistory ?? null,
    workshopProgress: p.workshopProgress ?? null,
    shareToken: p.shareToken ?? null,
    sheets: (p.sheets ?? []).map(
      (s: Partial<Sheet>): Sheet => ({
        name: str(s.name),
        length: num(s.length),
        width: num(s.width),
        thickness: num(s.thickness),
        material: str(s.material),
        quantity: num(s.quantity),
        price: num(s.price) ?? 0,
      }),
    ),
    parts: (p.parts ?? []).map(
      (x: Partial<Part>): Part => {
        const outline = normalizeOutline(x.outline);
        return {
        name: str(x.name),
        length: num(x.length),
        width: num(x.width),
        thickness: num(x.thickness),
        material: str(x.material),
        quantity: num(x.quantity),
        grain: !!x.grain,
        edgeL1: !!x.edgeL1,
        edgeL2: !!x.edgeL2,
        edgeW1: !!x.edgeW1,
        edgeW2: !!x.edgeW2,
        ...(outline ? { outline } : {}),
        };
      },
    ),
    options: {
      kerf: num(o.kerf) ?? d.kerf,
      trim: num(o.trim) ?? d.trim,
      guillotine: o.guillotine ?? d.guillotine,
      firstCut: (['AUTO', 'LENGTH', 'WIDTH'].includes(o.firstCut as string) ? o.firstCut : 'AUTO') as FirstCut,
      price: !!o.price,
      edgeThickness: num(o.edgeThickness) ?? d.edgeThickness,
      subtractEdge: !!o.subtractEdge,
      minOffcutLength: num(o.minOffcutLength) ?? d.minOffcutLength,
      minOffcutWidth: num(o.minOffcutWidth) ?? d.minOffcutWidth,
    },
  };
}

export function parseResult2D(json: string | null): Result2D | null {
  if (!json) return null;
  try {
    const r = JSON.parse(json) as Result2D;
    return Array.isArray(r?.sheets) && r.summary ? r : null;
  } catch {
    return null;
  }
}
