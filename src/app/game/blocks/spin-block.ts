import { afterNextRender, computed, type Injector, signal } from '@angular/core';
import type { BoardView } from '../board-view';
import type { GameAudio } from '../game-audio';
import type { GameSession, RevealToken } from '../game-session';
import type { Board, GameDefinition } from '../game-session.model';
import { evaluateBoard } from '../spin-rules';

export class SpinBlock {
  readonly message = signal('');
  readonly reveal = signal<{
    token: RevealToken;
    board: Board;
    balance: number;
  } | null>(null);
  readonly winningRows = computed(() => {
    const state = this.session.state();
    if (state.phase !== 'idle' || !state.latestResult?.creditsAwarded) return [];

    const { board, creditsAwarded } = state.latestResult;
    const win = evaluateBoard(board, this.definition.awards);
    return win.creditsAwarded === creditsAwarded ? win.winningRows : [];
  });

  constructor(
    private readonly session: GameSession,
    private readonly definition: GameDefinition,
    private readonly audio: GameAudio,
    private readonly injector: Injector,
  ) {}

  leave(): void {
    this.audio.interruptReveal();
    const reveal = this.reveal();
    if (reveal) this.finishReveal(reveal.token);
    this.message.set('');
  }

  async spin(board: BoardView): Promise<void> {
    const previous = this.session.state();
    if (board.status() !== 'ready' || previous.phase !== 'idle') return;

    this.message.set('');
    const spin = this.session.spin();
    if (!spin.ok) {
      if (spin.reason === 'calculation-failed') this.message.set('Spin failed. Try again.');
      return;
    }

    this.reveal.set({ token: spin.revealToken, board: previous.board, balance: previous.balance });
    this.audio.startSpin(spin.revealToken);
    try {
      await board.reveal(spin.result.board, (settledColumns) =>
        this.audio.updateReels(spin.revealToken, settledColumns),
      );
    } catch {
      // The session has already saved the result, so publish it even if animation fails.
    } finally {
      this.audio.finishReels(spin.revealToken);
      if (this.finishReveal(spin.revealToken)) {
        afterNextRender(
          () => this.audio.publishResult(spin.revealToken, spin.result.creditsAwarded),
          { injector: this.injector },
        );
      }
    }
  }

  reset(): void {
    if (this.session.reset().ok) this.message.set('Credits and board reset.');
  }

  private finishReveal(token: RevealToken): boolean {
    if (this.reveal()?.token !== token) return false;
    this.session.finishReveal(token);
    this.reveal.set(null);
    return true;
  }
}
