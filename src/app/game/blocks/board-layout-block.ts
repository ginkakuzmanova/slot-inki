import type { Container } from 'pixi.js';
import { BOARD_SIZE, type Board } from '../game-session.model';
import type { WinningRow } from '../spin-rules';
import { CELL_STEP, type BoardRenderer } from './board-renderer';
import { SymbolBlock } from './symbol-block';
import { WinBlock, type WinningFace } from './win-block';

export class BoardLayoutBlock {
  readonly wins = new WinBlock();
  private readonly symbols = new SymbolBlock();

  setColumns(
    rows: Board,
    { app, pixi: { Container, Graphics, Sprite, Text }, textures }: BoardRenderer,
    winningRows: readonly WinningRow[] = [],
  ): Container[] {
    this.wins.stop();
    for (const child of app.stage.removeChildren()) child.destroy({ children: true });

    const winningFaces: WinningFace[] = [];

    const columns = Array.from({ length: BOARD_SIZE }, (_, x) => {
      const column = app.stage.addChild(new Container({ x: x * CELL_STEP }));
      const tiles = column.addChild(new Graphics());
      rows.forEach((row, y) => {
        const symbol = row[x];
        const top = y * CELL_STEP;
        tiles
          .roundRect(3, top + 3, 94, 94, 6)
          .fill('#392820')
          .stroke({ color: '#9f704c', width: 2 })
          .roundRect(7, top + 7, 86, 86, 4)
          .fill('#22201f')
          .stroke({ color: '#100e0d', width: 2 });

        const face = this.symbols.create(symbol, top, { Sprite, Text }, textures);
        column.addChild(face);
        if (winningRows.some((win) => win.rowIndex === y && x < win.length)) {
          winningFaces.push({ face, x: x * CELL_STEP + CELL_STEP / 2, y: top + CELL_STEP / 2 });
        }
      });
      return column;
    });

    this.wins.show(app, Graphics, winningFaces);

    return columns;
  }
}
