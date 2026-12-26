import { calculateSpin, evaluateBoard, gameDefinition } from './spin-rules';

describe('spin rules', () => {
  const { awards, startingBoard, symbolIds } = gameDefinition;

  it('pays each longest left prefix and adds the awards', () => {
    const board = [
      ['A', 'A', 'A', 'K', 'A'],
      ['K', 'K', 'K', 'K', 'A'],
      ['Q', 'Q', 'Q', 'Q', 'Q'],
      ['J', 'A', 'A', 'A', 'A'],
      ['J', 'J', 'A', 'J', 'J'],
    ];

    expect(evaluateBoard(board, awards)).toEqual({
      creditsAwarded: 590,
      winningRows: [
        { rowIndex: 0, length: 3 },
        { rowIndex: 1, length: 4 },
        { rowIndex: 2, length: 5 },
      ],
    });
  });

  it('awards zero for a board without a winning prefix', () => {
    expect(evaluateBoard(startingBoard, awards)).toEqual({ creditsAwarded: 0, winningRows: [] });
  });

  it.each([0, 0.99999])(
    'AC-2 draws one sample per cell across all symbol buckets at offset %f',
    (offset) => {
      let draws = 0;
      const indices = [0, 0, 0, 1, 2, ...Array.from({ length: 20 }, (_, index) => (index + 3) % 8)];
      const outcome = calculateSpin(
        gameDefinition,
        () => (indices[draws++] + offset) / symbolIds.length,
      );

      expect(draws).toBe(25);
      expect(outcome.board.flat()).toEqual(indices.map((index) => symbolIds[index]));
      expect(outcome.creditsAwarded).toBe(40);
    },
  );
});
