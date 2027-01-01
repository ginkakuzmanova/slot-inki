import type { Texture } from 'pixi.js';
import { CELL_STEP } from './board-renderer';

export const symbols = new Map([
  ['✦', { name: 'Jaguar', file: 'jaguar.webp', fallback: '✦', ink: '#ffae9f' }],
  ['☾', { name: 'Serpent', file: 'serpent.webp', fallback: '☾', ink: '#82f6c6' }],
  ['◆', { name: 'Macaw', file: 'macaw.webp', fallback: '◆', ink: '#9adaff' }],
  ['A', { name: 'Sun Disc', file: 'sun.webp', fallback: '☼', ink: '#ffe1a3' }],
  ['K', { name: 'Temple Idol', file: 'idol.webp', fallback: '▣', ink: '#9ef3de' }],
  ['Q', { name: 'Lotus', file: 'lotus.webp', fallback: '✿', ink: '#ecbbff' }],
  ['J', { name: 'Drum', file: 'drum.webp', fallback: '◉', ink: '#ffc497' }],
  ['10', { name: 'Crystal', file: 'crystal.webp', fallback: '▲', ink: '#9cf4fb' }],
]);

export class SymbolBlock {
  create(
    symbol: string,
    top: number,
    { Sprite, Text }: Pick<typeof import('pixi.js'), 'Sprite' | 'Text'>,
    textures: ReadonlyMap<string, Texture>,
  ) {
    const art = symbols.get(symbol);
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
    return face;
  }
}
