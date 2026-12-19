import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ALGORITHMS, AlgorithmId, CutResult, Project, User } from './models';

/** Wszystko przez nginx (/api -> backend). Lokalnie ng serve proxy'uje /api na :8080 (proxy.conf.json). */
export const API = '/api';

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  login(username: string, password: string): Observable<string> {
    return this.http.post<{ jwtToken: string }>(`${API}/user/auth`, { username, password }).pipe(map((r) => r.jwtToken));
  }

  register(username: string, password: string, email: string): Observable<unknown> {
    return this.http.post(`${API}/user/register`, { username, password, email });
  }

  me(): Observable<User> {
    return this.http.get<User>(`${API}/user`).pipe(map(normalizeUser));
  }

  updateUser(patch: UserPatch): Observable<User> {
    return this.http.patch<User>(`${API}/user`, patch).pipe(map(normalizeUser));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<unknown> {
    return this.http.put(`${API}/user/password`, { currentPassword, newPassword });
  }

  getLogo(): Observable<string | null> {
    return this.http.get<{ logo?: string }>(`${API}/user/logo`).pipe(map((r) => r.logo ?? null));
  }

  setLogo(logo: string | null): Observable<unknown> {
    return this.http.put(`${API}/user/logo`, { logo });
  }

  deleteAccount(password: string): Observable<unknown> {
    return this.http.post(`${API}/user/delete`, { password });
  }

  saveProject(project: Project): Observable<unknown> {
    return this.http.patch(`${API}/user/project/${project.id}`, project);
  }

  /** source = kopia/szablon; bez niego projekt domyślny. */
  addProject(source?: Project): Observable<Project> {
    const body = source ? { ...source, id: undefined } : null;
    return this.http.post<Project>(`${API}/user/project`, body).pipe(map(normalizeProject));
  }

  share(id: number): Observable<string> {
    return this.http.post<{ token: string }>(`${API}/user/project/${id}/share`, null).pipe(map((r) => r.token));
  }

  unshare(id: number): Observable<unknown> {
    return this.http.delete(`${API}/user/project/${id}/share`);
  }

  removeProject(id: number): Observable<unknown> {
    return this.http.delete(`${API}/user/project/${id}`);
  }

  calculate(project: Project, loggedIn: boolean): Observable<CutResult> {
    return this.http.post<CutResult>(`${API}/${loggedIn ? 'cut' : 'cutfree'}`, project);
  }
}

export interface UserPatch {
  email?: string;
  phone?: string;
  website?: string;
  activeProjectId?: number;
  defaultKerf?: number;
  defaultTrim?: number;
  currency?: string;
  unit?: string;
  companyName?: string;
  companyDetails?: string;
  quoteSettings?: string;
}

export const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export function normalizeProject(p: Project): Project {
  const o = p.cutOptions ?? ({} as Project['cutOptions']);
  return {
    id: p.id,
    projectName: p.projectName ?? 'Projekt',
    projectCreated: p.projectCreated,
    projectModified: p.projectModified,
    projectResults: p.projectResults ?? null,
    resultHistory: p.resultHistory ?? null,
    workshopProgress: p.workshopProgress ?? null,
    shareToken: p.shareToken ?? null,
    cutList: (p.cutList ?? []).map((c) => ({
      cutLength: num(c.cutLength),
      cutPcs: num(c.cutPcs),
      angleLeft: num(c.angleLeft),
      angleRight: num(c.angleRight),
    })),
    stockList: (p.stockList ?? []).map((s) => ({
      stockLength: num(s.stockLength),
      stockPcs: num(s.stockPcs),
      stockPrice: num(s.stockPrice) ?? 0,
    })),
    cutOptions: {
      algorithm: ALGORITHMS.some((a) => a.id === o.algorithm)
        ? (o.algorithm as AlgorithmId)
        : o.optionAlgo
          ? 'LEGACY'
          : 'FIRST_FIT',
      optionWasteTolerance: num(o.optionWasteTolerance) ?? 5,
      optionMinOffcut: num(o.optionMinOffcut) ?? 0,
      optionStackResult: !!o.optionStackResult,
      optionSzrank: num(o.optionSzrank) ?? 0,
      optionPrice: !!o.optionPrice,
      optionAlgo: !!o.optionAlgo,
      optionIterations: num(o.optionIterations) ?? 1000,
    },
  };
}

function normalizeUser(u: User): User {
  return {
    ...u,
    activeProjectModel: normalizeProject(u.activeProjectModel),
    savedProjectModels: (u.savedProjectModels ?? []).map(normalizeProject),
  };
}

/** Komunikat błędu z backendu ({message}) albo ogólny. */
export function errorMessage(err: unknown, fallback = 'Coś poszło nie tak. Spróbuj ponownie.'): string {
  const e = err as { error?: { message?: string }; status?: number };
  if (e?.error?.message) return e.error.message;
  if (e?.status === 0) return 'Brak połączenia z serwerem.';
  return fallback;
}
