import type { Injector } from '@angular/core';
import { PaytableBlock } from '../blocks/paytable-block';
import { SpinBlock } from '../blocks/spin-block';
import type { GameAudio } from '../game-audio';
import type { GameSession } from '../game-session';
import type { GameDefinition } from '../game-session.model';

export class PlayingState {
  readonly paytable = new PaytableBlock();
  readonly spin: SpinBlock;

  constructor(
    session: GameSession,
    definition: GameDefinition,
    audio: GameAudio,
    injector: Injector,
  ) {
    this.spin = new SpinBlock(session, definition, audio, injector);
  }

  leave(): void {
    this.spin.leave();
    this.paytable.close();
  }
}
