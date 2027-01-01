import type { Board } from '../game-session.model';
import { BOARD_SIZE } from '../game-session.model';
import { CELL_STEP, type BoardRenderer } from './board-renderer';
import type { BoardLayoutBlock } from './board-layout-block';

const REEL_DURATION_MS = 800;
const REEL_STOP_DELAY_MS = 150;

export class ReelBlock {
  private cancelReveal?: () => void;

  get revealing(): boolean {
    return this.cancelReveal !== undefined;
  }

  stop(): void {
    this.cancelReveal?.();
  }

  async reveal(
    previous: Board,
    result: Board,
    renderer: BoardRenderer | null,
    boardLayout: BoardLayoutBlock,
    onReelProgress: (settledColumns: number) => void,
  ): Promise<void> {
    if (!renderer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const { app } = renderer;
    // The canvas clips the reel strips, which roll from the old board to the settled result.
    const strip = [...result, ...previous.slice(1), previous[0], ...previous];
    const travel = (strip.length - BOARD_SIZE) * CELL_STEP;
    try {
      const reels = boardLayout.setColumns(strip, renderer);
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
}
