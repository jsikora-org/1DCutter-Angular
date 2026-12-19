/** Postęp w trybie warsztatowym (zapisywany w projekcie jako JSON; zerowany przy nowym obliczeniu). */
export interface WorkshopProgress {
  done: string[];
  /** 2D: bieżąca płyta (indeks fizycznej płyty) i bieżące cięcie (numer). */
  sheet?: number;
  cut?: number;
}

export function parseProgress(json: string | null | undefined): WorkshopProgress {
  if (!json) return { done: [] };
  try {
    const p = JSON.parse(json);
    return { done: Array.isArray(p?.done) ? p.done.filter((x: unknown) => typeof x === 'string') : [], sheet: p?.sheet, cut: p?.cut };
  } catch {
    return { done: [] };
  }
}

export function toggle(p: WorkshopProgress, key: string): WorkshopProgress {
  return { ...p, done: p.done.includes(key) ? p.done.filter((k) => k !== key) : [...p.done, key] };
}

export function setDone(p: WorkshopProgress, keys: string[], done: boolean): WorkshopProgress {
  const set = new Set(p.done);
  keys.forEach((k) => (done ? set.add(k) : set.delete(k)));
  return { ...p, done: [...set] };
}

/** Utrzymuje ekran włączony (tablet przy pile). Bez wsparcia przeglądarki — po cichu nic. */
export class ScreenWakeLock {
  private lock: { release(): Promise<void> } | null = null;
  private readonly onVisible = () => document.visibilityState === 'visible' && this.lock === null && this.active && void this.acquire();
  private active = false;

  async enable(): Promise<boolean> {
    this.active = true;
    document.addEventListener('visibilitychange', this.onVisible);
    return this.acquire();
  }

  async disable(): Promise<void> {
    this.active = false;
    document.removeEventListener('visibilitychange', this.onVisible);
    await this.lock?.release().catch(() => undefined);
    this.lock = null;
  }

  private async acquire(): Promise<boolean> {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void>; addEventListener(t: string, f: () => void): void }> } }).wakeLock;
    if (!wl) return false;
    try {
      const lock = await wl.request('screen');
      lock.addEventListener('release', () => (this.lock = null));
      this.lock = lock;
      return true;
    } catch {
      return false;
    }
  }
}
