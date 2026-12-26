import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { BoardView } from './game/board-view';
import { GameAudio } from './game/game-audio';
import { GAME_DEFINITION, GameSession, type RevealToken } from './game/game-session';
import type { Board } from './game/game-session.model';
import { evaluateBoard } from './game/spin-rules';

@Component({
  imports: [BoardView],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  private readonly session = inject(GameSession);
  private readonly injector = inject(Injector);
  private readonly title = viewChild.required<ElementRef<HTMLHeadingElement>>('title');

  protected readonly audio = inject(GameAudio);
  protected readonly state = this.session.state;
  protected readonly definition = inject(GAME_DEFINITION);
  protected readonly playing = signal(false);
  protected readonly paytableOpen = signal(false);
  protected readonly introLogoUnavailable = signal(false);
  protected readonly message = signal('');
  protected readonly reveal = signal<{
    token: RevealToken;
    board: Board;
    balance: number;
  } | null>(null);
  protected readonly winningRows = computed(() => {
    const state = this.state();
    if (state.phase !== 'idle' || !state.latestResult?.creditsAwarded) return [];

    const { board, creditsAwarded } = state.latestResult;
    const win = evaluateBoard(board, this.definition.awards);
    return win.creditsAwarded === creditsAwarded ? win.winningRows : [];
  });

  protected play(): void {
    this.audio.enterGame();
    this.session.open();
    this.showGame(true);
  }

  protected back(): void {
    this.audio.interruptReveal();
    const reveal = this.reveal();
    if (reveal) this.finishReveal(reveal.token);
    this.showGame(false);
  }

  protected async spin(board: BoardView): Promise<void> {
    const previous = this.state();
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

  protected reset(): void {
    if (this.session.reset().ok) this.message.set('Credits and board reset.');
  }

  private finishReveal(token: RevealToken): boolean {
    if (this.reveal()?.token !== token) return false;
    this.session.finishReveal(token);
    this.reveal.set(null);
    return true;
  }

  private showGame(playing: boolean): void {
    this.message.set('');
    this.paytableOpen.set(false);
    this.playing.set(playing);
    afterNextRender(() => this.title().nativeElement.focus(), { injector: this.injector });
  }
}
