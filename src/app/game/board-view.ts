import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { Application, Container, Texture } from 'pixi.js';
import { BOARD_SIZE, type Board } from './game-session.model';
import type { WinningRow } from './spin-rules';

const CELL_STEP = 100;
const BOARD_WIDTH = BOARD_SIZE * CELL_STEP;
const REEL_DURATION_MS = 800;
const REEL_STOP_DELAY_MS = 150;
const symbols = new Map([
  ['✦', { name: 'Jaguar', file: 'jaguar.webp', fallback: '✦', ink: '#ffae9f' }],
  ['☾', { name: 'Serpent', file: 'serpent.webp', fallback: '☾', ink: '#82f6c6' }],
  ['◆', { name: 'Macaw', file: 'macaw.webp', fallback: '◆', ink: '#9adaff' }],
  ['A', { name: 'Sun Disc', file: 'sun.webp', fallback: '☼', ink: '#ffe1a3' }],
  ['K', { name: 'Temple Idol', file: 'idol.webp', fallback: '▣', ink: '#9ef3de' }],
  ['Q', { name: 'Lotus', file: 'lotus.webp', fallback: '✿', ink: '#ecbbff' }],
  ['J', { name: 'Drum', file: 'drum.webp', fallback: '◉', ink: '#ffc497' }],
  ['10', { name: 'Crystal', file: 'crystal.webp', fallback: '▲', ink: '#9cf4fb' }],
]);

type BoardRenderer = {
  app: Application;
  pixi: typeof import('pixi.js');
  textures: ReadonlyMap<string, Texture>;
};

@Component({
  selector: 'app-board-view',
  template: `
    <canvas
      #canvas
      role="img"
      [attr.aria-label]="description()"
      [attr.aria-hidden]="status() === 'ready' ? null : 'true'"
    ></canvas>
  `,
  styles: `
    :host {
      display: block;
    }
    canvas {
      display: block;
      width: 100%;
      aspect-ratio: 1;
    }
  `,
})
export class BoardView {
  readonly board = input.required<Board>();
  readonly winningRows = input<readonly WinningRow[]>([]);
  private readonly boardStatus = signal<'loading' | 'ready' | 'failed'>('loading');
  readonly status = this.boardStatus.asReadonly();
  protected readonly description = computed(() => {
    const wins = this.winningRows();
    return this.board()
      .map((row, index) => {
        const names = row.map((id) => symbols.get(id)?.name ?? id).join(', ');
        const win = wins.find((entry) => entry.rowIndex === index);
        return `Row ${index + 1}: ${names}${win ? `, first ${win.length} pay` : ''}`;
      })
      .join('. ');
  });

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly destroyRef = inject(DestroyRef);
  private readonly renderer = signal<BoardRenderer | null>(null);
  private cancelReveal?: () => void;

  constructor() {
    afterNextRender(() => void this.initialize(this.canvas().nativeElement));
    effect(() => {
      const renderer = this.renderer();
      const board = this.board();
      const winningRows = this.winningRows();
      if (!renderer || this.cancelReveal) return;

      try {
        this.setColumns(board, renderer, winningRows);
        renderer.app.render();
        this.boardStatus.set('ready');
      } catch {
        this.boardStatus.set('failed');
      }
    });
    this.destroyRef.onDestroy(() => {
      this.cancelReveal?.();
      this.renderer()?.app.destroy(false, { children: true });
    });
  }

  async reveal(result: Board, onReelProgress: (settledColumns: number) => void): Promise<void> {
    const renderer = this.renderer();
    if (!renderer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const { app } = renderer;
    const previous = this.board();
    // The canvas clips the reel strips, which roll from the old board to the settled result.
    const strip = [...result, ...previous.slice(1), previous[0], ...previous];
    const travel = (strip.length - BOARD_SIZE) * CELL_STEP;
    try {
      const reels = this.setColumns(strip, renderer);
      for (const reel of reels) reel.y = -travel;

      onReelProgress(0);
      await new Promise<void>((resolve, reject) => {
        const start = performance.now();
        const duration = REEL_DURATION_MS + (reels.length - 1) * REEL_STOP_DELAY_MS;
        let settledColumns = 0;
        let frame = requestAnimationFrame(roll);
        this.cancelReveal = () => {
          cancelAnimationFrame(frame);
          resolve();
        };

        function roll(now: number): void {
          const elapsed = now - start;
          let settledThisFrame = 0;
          reels.forEach((reel, index) => {
            const stop = REEL_DURATION_MS + index * REEL_STOP_DELAY_MS;
            const remaining = Math.max(0, 1 - elapsed / stop);
            reel.y = -travel * remaining ** 2;
            if (elapsed >= stop) settledThisFrame++;
          });
          try {
            app.render();
          } catch (error) {
            reject(error);
            return;
          }

          if (settledThisFrame > settledColumns) {
            settledColumns = settledThisFrame;
            onReelProgress(settledColumns);
          }

          if (elapsed < duration) frame = requestAnimationFrame(roll);
          else resolve();
        }
      });
    } finally {
      this.cancelReveal = undefined;
    }
  }

  private async initialize(canvas: HTMLCanvasElement): Promise<void> {
    try {
      const pixi = await import('pixi.js');
      if (this.destroyRef.destroyed) return;

      const textures = new Map<string, Texture>();
      await Promise.all(
        Array.from(symbols, async ([id, { file }]) => {
          try {
            const url = new URL(`game/symbols/${file}`, canvas.baseURI).href;
            textures.set(id, await pixi.Assets.load<Texture>(url));
          } catch {
            // This emblem uses its fallback glyph when the image is unavailable.
          }
        }),
      );
      if (this.destroyRef.destroyed) return;

      const app = new pixi.Application();
      await app.init({
        canvas,
        width: BOARD_WIDTH,
        height: BOARD_WIDTH,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        background: '#211611',
        antialias: true,
        autoStart: false,
      });
      if (this.destroyRef.destroyed) {
        app.destroy(false, { children: true });
        return;
      }

      this.renderer.set({ app, pixi, textures });
    } catch {
      if (!this.destroyRef.destroyed) this.boardStatus.set('failed');
    }
  }

  private setColumns(
    rows: Board,
    { app, pixi: { Container, Graphics, Sprite, Text }, textures }: BoardRenderer,
    winningRows: readonly WinningRow[] = [],
  ): Container[] {
    for (const child of app.stage.removeChildren()) child.destroy({ children: true });

    const columns = Array.from({ length: BOARD_SIZE }, (_, x) => {
      const column = app.stage.addChild(new Container({ x: x * CELL_STEP }));
      const tiles = column.addChild(new Graphics());
      rows.forEach((row, y) => {
        const symbol = row[x];
        const top = y * CELL_STEP;
        const art = symbols.get(symbol);
        tiles
          .roundRect(3, top + 3, 94, 94, 6)
          .fill('#392820')
          .stroke({ color: '#9f704c', width: 2 })
          .roundRect(7, top + 7, 86, 86, 4)
          .fill('#22201f')
          .stroke({ color: '#100e0d', width: 2 });

        const texture = textures.get(symbol);
        const face = texture
          ? new Sprite({ texture, width: 92, height: 92 })
          : new Text({
              text: art?.fallback ?? symbol,
              style: {
                fill: art?.ink ?? '#ffe1a3',
                fontFamily: 'Georgia, serif',
                fontSize: 52,
                fontWeight: 'bold',
              },
            });
        face.anchor.set(0.5);
        face.position.set(CELL_STEP / 2, top + CELL_STEP / 2);
        column.addChild(face);
      });
      return column;
    });

    if (winningRows.length > 0) {
      const outline = app.stage.addChild(new Graphics());
      for (const { rowIndex, length } of winningRows) {
        for (let x = 0; x < length; x++) {
          outline
            .roundRect(x * CELL_STEP + 3, rowIndex * CELL_STEP + 3, 94, 94, 6)
            .stroke({ color: '#ffd37c', width: 5, alignment: 1 });
        }
      }
    }

    return columns;
  }
}
