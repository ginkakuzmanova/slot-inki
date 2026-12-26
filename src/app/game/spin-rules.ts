import {
  BOARD_SIZE,
  type Board,
  type GameDefinition,
  type SpinOutcome,
} from './game-session.model';

const symbolIds = ['✦', 'K', '◆', 'A', '☾', 'Q', '10', 'J'];

export const gameDefinition: GameDefinition = {
  startingCredits: 100,
  spinCost: 5,
  awards: [
    { length: 3, credits: 40 },
    { length: 4, credits: 150 },
    { length: 5, credits: 400 },
  ],
  symbolIds,
  startingBoard: [
    ['✦', 'K', '◆', 'A', '☾'],
    ['Q', '☾', '10', '◆', 'J'],
    ['◆', 'A', '✦', 'K', '10'],
    ['J', '◆', 'Q', '☾', 'A'],
    ['10', '✦', 'K', 'J', '◆'],
  ],
};

export interface WinningRow {
  readonly rowIndex: number;
  readonly length: number;
}

export function evaluateBoard(board: Board, awards: GameDefinition['awards']) {
  const winningRows: WinningRow[] = [];
  let creditsAwarded = 0;

  board.forEach((row, rowIndex) => {
    let length = 1;
    while (length < row.length && row[length] === row[0]) {
      length++;
    }

    const award = awards.find((entry) => entry.length === length);
    if (award) {
      winningRows.push({ rowIndex, length });
      creditsAwarded += award.credits;
    }
  });

  return { creditsAwarded, winningRows };
}

export function calculateSpin(definition: GameDefinition, random = Math.random): SpinOutcome {
  const { symbolIds, awards } = definition;
  const board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => symbolIds[Math.floor(random() * symbolIds.length)]),
  );
  return { board, creditsAwarded: evaluateBoard(board, awards).creditsAwarded };
}
