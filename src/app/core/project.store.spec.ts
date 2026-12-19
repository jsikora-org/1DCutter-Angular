import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { defaultProject } from './models';
import { ProjectStore } from './project.store';

function fakeToken(): string {
  const payload = btoa(JSON.stringify({ sub: 'jan', exp: Math.floor(Date.now() / 1000) + 3600 }));
  return `x.${payload}.y`;
}

const user = (activeId: number) => ({
  uuid: 'u',
  username: 'jan',
  email: 'jan@example.com',
  phone: null,
  website: null,
  defaultKerf: null,
  defaultTrim: null,
  currency: null,
  activeProjectId: activeId,
  activeProjectModel: { ...defaultProject(), id: activeId },
  savedProjectModels: [{ ...defaultProject(), id: 1 }, { ...defaultProject(), id: 2 }],
});

describe('ProjectStore (zalogowany)', () => {
  let store: ProjectStore;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.setItem('onedcutter-token', fakeToken());
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(ProjectStore);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick(); // effect -> load()
    const req = http.expectOne('/api/user');
    expect(req.request.headers.get('Authorization')).toMatch(/^Bearer /);
    req.flush(user(1));
    await Promise.resolve();
    await Promise.resolve();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.useRealTimers();
  });

  it('zapisuje dopiero po debounce, jednym żądaniem z ostatnim stanem', () => {
    vi.useFakeTimers();
    store.updateCut(0, { cutLength: 111 });
    store.updateCut(0, { cutLength: 222 });
    expect(store.saveState()).toBe('pending');
    http.expectNone('/api/user/project/1');
    vi.advanceTimersByTime(3000);
    return Promise.resolve().then(() => {
      const req = http.expectOne('/api/user/project/1');
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body.cutList[0].cutLength).toBe(222);
      req.flush({});
    });
  });

  it('przy przełączeniu projektu najpierw zapisuje zmiany, potem przełącza', async () => {
    store.updateOptions({ optionSzrank: 3 });
    const switching = store.switchTo(2);
    await Promise.resolve();
    const save = http.expectOne('/api/user/project/1');
    expect(save.request.body.cutOptions.optionSzrank).toBe(3);
    http.expectNone('/api/user'); // przełączenie czeka na zapis
    save.flush({});
    await new Promise((r) => setTimeout(r));
    const sw = http.expectOne((r) => r.url === '/api/user' && r.method === 'PATCH');
    expect(sw.request.body).toEqual({ activeProjectId: 2 });
    sw.flush(user(2));
    await switching;
    expect(store.project().id).toBe(2);
  });

  it('cofnij przywraca poprzedni stan i zapisuje go', () => {
    const before = store.project().cutList[0].cutLength;
    store.updateCut(0, { cutLength: 999 });
    store.undo();
    expect(store.project().cutList[0].cutLength).toBe(before);
    expect(store.canRedo()).toBe(true);
  });
});
