import type { Application, Texture } from 'pixi.js';
import { BOARD_SIZE } from '../game-session.model';

export const CELL_STEP = 100;
export const BOARD_WIDTH = BOARD_SIZE * CELL_STEP;

export type BoardRenderer = {
  app: Application;
  pixi: typeof import('pixi.js');
  textures: ReadonlyMap<string, Texture>;
};
