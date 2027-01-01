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
import type { Texture } from 'pixi.js';
import { type Board } from './game-session.model';
import type { WinningRow } from './spin-rules';

import { BOARD_WIDTH, type BoardRenderer } from './blocks/board-renderer';
import { BoardLayoutBlock } from './blocks/board-layout-block';
import { ReelBlock } from './blocks/reel-block';
import { symbols } from './blocks/symbol-block';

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
  private readonly boardLayout = new BoardLayoutBlock();
  private readonly reels = new ReelBlock();

  constructor() {
    afterNextRender(() => void this.initialize(this.canvas().nativeElement));
    effect(() => {
      const renderer = this.renderer();
      const board = this.board();
      const winningRows = this.winningRows();
      if (!renderer || this.reels.revealing) return;

      try {
        this.boardLayout.setColumns(board, renderer, winningRows);
        renderer.app.render();
        this.boardStatus.set('ready');
      } catch {
        this.boardStatus.set('failed');
      }
    });
    this.destroyRef.onDestroy(() => {
      this.reels.stop();
      this.boardLayout.wins.stop();
      this.renderer()?.app.destroy(false, { children: true });
    });
  }

  reveal(result: Board, onReelProgress: (settledColumns: number) => void): Promise<void> {
    return this.reels.reveal(
      this.board(),
      result,
      this.renderer(),
      this.boardLayout,
      onReelProgress,
    );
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
}
