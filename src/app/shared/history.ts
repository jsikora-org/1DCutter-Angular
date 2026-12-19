import { signal } from '@angular/core';

/**
 * Cofnij/ponów dla edytora projektu. Szybkie kolejne zmiany (np. wpisywanie liczby cyfra po cyfrze) łączą
 * się w jeden krok, jeśli przyszły w odstępie < mergeMs.
 */
export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  private lastRecord = 0;

  readonly canUndo = signal(false);
  readonly canRedo = signal(false);

  constructor(
    private readonly limit = 100,
    private readonly mergeMs = 700,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** Zapamiętuje stan sprzed zmiany. */
  record(previous: T): void {
    const t = this.now();
    if (this.past.length === 0 || t - this.lastRecord >= this.mergeMs) {
      this.past.push(previous);
      if (this.past.length > this.limit) this.past.shift();
    }
    this.lastRecord = t;
    this.future = [];
    this.sync();
  }

  undo(current: T): T | null {
    const prev = this.past.pop();
    if (prev === undefined) return null;
    this.future.push(current);
    this.lastRecord = 0;
    this.sync();
    return prev;
  }

  redo(current: T): T | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(current);
    this.lastRecord = 0;
    this.sync();
    return next;
  }

  reset(): void {
    this.past = [];
    this.future = [];
    this.lastRecord = 0;
    this.sync();
  }

  private sync(): void {
    this.canUndo.set(this.past.length > 0);
    this.canRedo.set(this.future.length > 0);
  }
}
