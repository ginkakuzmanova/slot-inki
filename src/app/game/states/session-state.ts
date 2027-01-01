import type { SessionSnapshot } from '../game-session.model';

export type RevealToken = symbol;

export class UnopenedSessionState {
  readonly phase = 'unopened';
}

export class IdleSessionState {
  readonly phase = 'idle';

  constructor(readonly snapshot: SessionSnapshot) {}
}

export class RevealingSessionState {
  readonly phase = 'revealing';

  constructor(
    readonly snapshot: SessionSnapshot,
    readonly revealToken: RevealToken,
  ) {}

  finish(token: RevealToken): IdleSessionState | RevealingSessionState {
    return this.revealToken === token ? new IdleSessionState(this.snapshot) : this;
  }
}

export type SessionState = UnopenedSessionState | IdleSessionState | RevealingSessionState;
