import { Injectable } from '@angular/core';

/** Store'y rejestrują tu swój flush(), żeby np. wylogowanie mogło najpierw dosłać zmiany z obu trybów. */
@Injectable({ providedIn: 'root' })
export class SaveRegistry {
  private readonly flushers = new Set<() => Promise<void>>();

  register(flush: () => Promise<void>): void {
    this.flushers.add(flush);
  }

  async flushAll(): Promise<void> {
    await Promise.all([...this.flushers].map((f) => f()));
  }
}
