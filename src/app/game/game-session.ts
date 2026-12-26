import { computed, DOCUMENT, inject, Injectable, InjectionToken, signal } from '@angular/core';
import {
  type GameDefinition,
  type SessionSnapshot,
  type SpinCalculator,
  type SpinResult,
  isCreditAmount,
  parseSnapshot,
  prepareGameDefinition,
  readSpinResult,
  SESSION_STORAGE_KEY,
} from './game-session.model';

export const GAME_DEFINITION = new InjectionToken<GameDefinition>('Game definition');
export const SPIN_CALCULATOR = new InjectionToken<SpinCalculator>('Spin calculator');
export type RevealToken = symbol;

interface ActiveSession {
  readonly snapshot: SessionSnapshot;
  readonly revealToken: RevealToken | null;
}

type SpinResponse =
  | { readonly ok: true; readonly result: SpinResult; readonly revealToken: RevealToken }
  | {
      readonly ok: false;
      readonly reason: 'not-open' | 'busy' | 'insufficient-credits' | 'calculation-failed';
    };

@Injectable({ providedIn: 'root' })
export class GameSession {
  private readonly definition = prepareGameDefinition(inject(GAME_DEFINITION));
  private readonly calculateSpin = inject(SPIN_CALCULATOR);
  private readonly document = inject(DOCUMENT);
  private readonly activeSession = signal<ActiveSession | null>(null);
  private readonly storageNotice = signal(false);
  private changing = false;

  readonly state = computed(() => {
    const active = this.activeSession();
    const storageNotice = this.storageNotice();
    if (!active) {
      return { phase: 'unopened', storageNotice, canAffordSpin: false } as const;
    }

    const { balance, latestResult } = active.snapshot;
    return {
      phase: active.revealToken === null ? 'idle' : 'revealing',
      board: latestResult?.board ?? this.definition.startingBoard,
      balance,
      latestResult,
      canAffordSpin: balance >= this.definition.spinCost,
      storageNotice,
    } as const;
  });

  open(): void {
    if (this.activeSession() || this.changing) {
      return;
    }

    this.changing = true;
    try {
      this.activeSession.set({
        snapshot: this.restore() ?? this.freshSnapshot(),
        revealToken: null,
      });
    } finally {
      this.changing = false;
    }
  }

  spin(): SpinResponse {
    const active = this.activeSession();
    if (!active) {
      return { ok: false, reason: 'not-open' };
    }
    if (this.changing || active.revealToken !== null) {
      return { ok: false, reason: 'busy' };
    }

    const { spinCost, symbolIds } = this.definition;
    if (active.snapshot.balance < spinCost) {
      return { ok: false, reason: 'insufficient-credits' };
    }

    this.changing = true;
    try {
      let result: SpinResult | null;
      try {
        const { board, creditsAwarded } = this.calculateSpin();
        result = readSpinResult({ board, creditsAwarded, creditsCharged: spinCost }, symbolIds);
      } catch {
        return { ok: false, reason: 'calculation-failed' };
      }

      if (!result) {
        return { ok: false, reason: 'calculation-failed' };
      }
      const balance = active.snapshot.balance - result.creditsCharged + result.creditsAwarded;
      if (!isCreditAmount(balance)) {
        return { ok: false, reason: 'calculation-failed' };
      }

      const revealToken = Symbol();
      this.commit({ version: 1, balance, latestResult: result }, revealToken);
      return { ok: true, result, revealToken };
    } finally {
      this.changing = false;
    }
  }

  finishReveal(token: RevealToken): void {
    const active = this.activeSession();
    if (active && active.revealToken === token) {
      this.activeSession.set({ snapshot: active.snapshot, revealToken: null });
    }
  }

  reset() {
    const active = this.activeSession();
    if (!active) {
      return { ok: false, reason: 'not-open' } as const;
    }
    if (this.changing || active.revealToken !== null) {
      return { ok: false, reason: 'busy' } as const;
    }

    this.changing = true;
    try {
      this.commit(this.freshSnapshot(), null);
      return { ok: true, state: this.state() } as const;
    } finally {
      this.changing = false;
    }
  }

  private freshSnapshot(): SessionSnapshot {
    return { version: 1, balance: this.definition.startingCredits, latestResult: null };
  }

  private get storage(): Storage {
    const storage = this.document.defaultView?.sessionStorage;
    if (!storage) {
      throw new Error('Session storage unavailable');
    }
    return storage;
  }

  private restore(): SessionSnapshot | null {
    try {
      const saved = this.storage.getItem(SESSION_STORAGE_KEY);
      return saved === null ? null : parseSnapshot(saved, this.definition.symbolIds);
    } catch {
      this.storageNotice.set(true);
      return null;
    }
  }

  private commit(snapshot: SessionSnapshot, revealToken: RevealToken | null): void {
    this.activeSession.set({ snapshot, revealToken });
    try {
      this.storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      this.storageNotice.set(true);
    }
  }
}
