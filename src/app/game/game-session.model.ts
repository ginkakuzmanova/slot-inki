export const SESSION_STORAGE_KEY = 'slot-inki:game-session';
export const BOARD_SIZE = 5;

export type Board = readonly (readonly string[])[];

export interface GameDefinition {
  readonly startingCredits: number;
  readonly spinCost: number;
  readonly awards: readonly { readonly length: number; readonly credits: number }[];
  readonly startingBoard: Board;
  readonly symbolIds: readonly string[];
}

export interface SpinOutcome {
  readonly board: Board;
  readonly creditsAwarded: number;
}

export type SpinCalculator = () => SpinOutcome;

export interface SpinResult extends SpinOutcome {
  readonly creditsCharged: number;
}

export interface SessionSnapshot {
  readonly version: 1;
  readonly balance: number;
  readonly latestResult: SpinResult | null;
}

export function isCreditAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readBoard(value: unknown, symbolIds: ReadonlySet<string>): Board | null {
  if (!Array.isArray(value) || value.length !== BOARD_SIZE) {
    return null;
  }

  const board: (readonly string[])[] = [];
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== BOARD_SIZE) {
      return null;
    }

    const symbols: unknown[] = Array.from(row);
    if (
      !symbols.every(
        (symbol): symbol is string => typeof symbol === 'string' && symbolIds.has(symbol),
      )
    ) {
      return null;
    }

    board.push(Object.freeze(symbols));
  }
  return Object.freeze(board);
}

export function prepareGameDefinition(definition: GameDefinition) {
  const { startingCredits, spinCost } = definition;
  const symbolIds = new Set(definition.symbolIds);
  const startingBoard = readBoard(definition.startingBoard, symbolIds);

  if (
    !isCreditAmount(spinCost) ||
    spinCost === 0 ||
    !isCreditAmount(startingCredits) ||
    startingCredits < spinCost ||
    symbolIds.size !== definition.symbolIds.length ||
    [...symbolIds].some((id) => typeof id !== 'string') ||
    !startingBoard
  ) {
    throw new Error('Invalid game definition');
  }

  return { startingCredits, spinCost, startingBoard, symbolIds };
}

export function readSpinResult(value: unknown, symbolIds: ReadonlySet<string>): SpinResult | null {
  if (
    !isRecord(value) ||
    !isCreditAmount(value['creditsCharged']) ||
    value['creditsCharged'] === 0 ||
    !isCreditAmount(value['creditsAwarded'])
  ) {
    return null;
  }

  const board = readBoard(value['board'], symbolIds);
  if (!board) {
    return null;
  }

  return Object.freeze({
    board,
    creditsCharged: value['creditsCharged'],
    creditsAwarded: value['creditsAwarded'],
  });
}

export function parseSnapshot(
  saved: string,
  symbolIds: ReadonlySet<string>,
): SessionSnapshot | null {
  let value: unknown;
  try {
    value = JSON.parse(saved);
  } catch {
    return null;
  }

  if (!isRecord(value) || value['version'] !== 1 || !isCreditAmount(value['balance'])) {
    return null;
  }

  const latestResult = value['latestResult'];
  const validatedResult = latestResult === null ? null : readSpinResult(latestResult, symbolIds);
  if (latestResult !== null && validatedResult === null) {
    return null;
  }

  return { version: 1, balance: value['balance'], latestResult: validatedResult };
}
