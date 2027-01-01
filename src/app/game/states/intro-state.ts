import { signal } from '@angular/core';
import type { GameAudio } from '../game-audio';
import type { GameSession } from '../game-session';

export class IntroState {
  private readonly unavailable = signal(false);
  readonly logoUnavailable = this.unavailable.asReadonly();

  logoFailed(): void {
    this.unavailable.set(true);
  }

  play(session: GameSession, audio: GameAudio): void {
    audio.enterGame();
    session.open();
  }
}
