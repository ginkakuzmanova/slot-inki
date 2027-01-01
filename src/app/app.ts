import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { BoardView } from './game/board-view';
import { GameAudio } from './game/game-audio';
import { GAME_DEFINITION, GameSession } from './game/game-session';
import { IntroState } from './game/states/intro-state';
import { PlayingState } from './game/states/playing-state';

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
  protected readonly intro = new IntroState();
  protected readonly game = new PlayingState(
    this.session,
    this.definition,
    this.audio,
    this.injector,
  );
  protected readonly screen = signal<IntroState | PlayingState>(this.intro);

  protected play(): void {
    this.intro.play(this.session, this.audio);
    this.show(this.game);
  }

  protected back(): void {
    this.game.leave();
    this.show(this.intro);
  }

  private show(screen: IntroState | PlayingState): void {
    this.screen.set(screen);
    afterNextRender(() => this.title().nativeElement.focus(), { injector: this.injector });
  }
}
