import { TestBed } from '@angular/core/testing';
import { GAME_DEFINITION, GameSession, SPIN_CALCULATOR } from './game-session';
import { type GameDefinition, type SpinOutcome, SESSION_STORAGE_KEY } from './game-session.model';

const makeBoard = (symbol: string) =>
  Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => symbol));
const initialBoard = makeBoard('leaf');
const resultBoard = makeBoard('gem');
const definition: GameDefinition = {
  awards: [],
  startingCredits: 20,
  spinCost: 5,
  startingBoard: initialBoard,
  symbolIds: ['leaf', 'gem'],
};

describe('GameSession', () => {
  const calculator = vi.fn<() => SpinOutcome>();
  const saved = () => window.sessionStorage.getItem(SESSION_STORAGE_KEY);
  const save = (snapshot: unknown) =>
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snapshot));
  let session: GameSession;

  function newSession() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: GAME_DEFINITION, useValue: definition },
        { provide: SPIN_CALCULATOR, useValue: calculator },
      ],
    });
    return TestBed.inject(GameSession);
  }

  function settledSpin() {
    const spin = session.spin();
    if (!spin.ok) {
      throw new Error(spin.reason);
    }
    return spin;
  }

  beforeEach(() => {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    calculator.mockReset().mockReturnValue({ board: resultBoard, creditsAwarded: 0 });
    session = newSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  });

  it('opens with the fixed board and reuses the active session on reentry', () => {
    expect(session.state().phase).toBe('unopened');
    expect(session.spin()).toEqual({ ok: false, reason: 'not-open' });
    expect(session.reset()).toEqual({ ok: false, reason: 'not-open' });

    session.open();
    expect(session.state()).toEqual({
      phase: 'idle',
      board: initialBoard,
      balance: 20,
      latestResult: null,
      canAffordSpin: true,
      storageNotice: false,
    });

    const { revealToken, result } = settledSpin();
    session.finishReveal(revealToken);
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    session.open();
    expect(session.state()).toMatchObject({
      balance: 15,
      latestResult: result,
      board: resultBoard,
    });
  });

  it.each([0, 9])('settles and saves once before revealing an award of %i', (creditsAwarded) => {
    calculator.mockReturnValue({ board: resultBoard, creditsAwarded });
    const write = vi.spyOn(Storage.prototype, 'setItem');
    session.open();

    const { revealToken, result } = settledSpin();
    expect(calculator).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ board: resultBoard, creditsCharged: 5, creditsAwarded });
    expect(saved()).toBe(
      JSON.stringify({ version: 1, balance: 15 + creditsAwarded, latestResult: result }),
    );
    expect(session.state()).toMatchObject({ phase: 'revealing', balance: 15 + creditsAwarded });

    session.finishReveal(revealToken);
    expect(session.state()).toMatchObject({ phase: 'idle', balance: 15 + creditsAwarded });
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('blocks competing actions and ignores stale reveal callbacks', () => {
    session.open();
    calculator.mockImplementationOnce(() => {
      expect(session.spin()).toEqual({ ok: false, reason: 'busy' });
      expect(session.reset()).toEqual({ ok: false, reason: 'busy' });
      return { board: resultBoard, creditsAwarded: 0 };
    });

    const first = settledSpin();
    expect(session.spin()).toEqual({ ok: false, reason: 'busy' });
    expect(session.reset()).toEqual({ ok: false, reason: 'busy' });
    session.finishReveal(first.revealToken);
    const second = settledSpin();
    session.finishReveal(first.revealToken);
    session.finishReveal(Symbol());
    expect(session.state().phase).toBe('revealing');
    session.finishReveal(second.revealToken);
    session.finishReveal(second.revealToken);
    expect(session.state()).toMatchObject({ phase: 'idle', balance: 10 });
    expect(calculator).toHaveBeenCalledTimes(2);
  });

  it('lets an idle player with insufficient credits reset', () => {
    save({ version: 1, balance: 4, latestResult: null });
    session.open();
    expect(session.state().canAffordSpin).toBe(false);
    expect(session.spin()).toEqual({ ok: false, reason: 'insufficient-credits' });
    expect(calculator).not.toHaveBeenCalled();
    expect(session.reset()).toMatchObject({
      ok: true,
      state: { balance: 20, canAffordSpin: true },
    });
  });

  it('preserves the prior result after thrown, malformed, or overflowing calculations', () => {
    session.open();
    const previous = settledSpin();
    session.finishReveal(previous.revealToken);
    const priorSnapshot = saved();
    calculator
      .mockImplementationOnce(() => {
        throw new Error('Calculation failed');
      })
      .mockReturnValueOnce({ board: makeBoard('unknown'), creditsAwarded: 0 })
      .mockReturnValueOnce({ board: resultBoard, creditsAwarded: Number.MAX_SAFE_INTEGER });

    for (let attempt = 0; attempt < 3; attempt++) {
      expect(session.spin()).toEqual({ ok: false, reason: 'calculation-failed' });
      expect(session.state()).toMatchObject({
        phase: 'idle',
        balance: 15,
        latestResult: previous.result,
      });
      expect(saved()).toBe(priorSnapshot);
    }
    expect(session.spin()).toMatchObject({ ok: true });
  });

  it('resets the board, balance, and saved result immediately', () => {
    session.open();
    const { revealToken } = settledSpin();
    session.finishReveal(revealToken);
    expect(session.reset()).toMatchObject({ ok: true });
    expect(session.state()).toMatchObject({ board: initialBoard, balance: 20, latestResult: null });
    expect(saved()).toBe(JSON.stringify({ version: 1, balance: 20, latestResult: null }));
  });

  it('restores a settled spin into an idle session after reload', () => {
    session.open();
    const { result } = settledSpin();
    expect(session.state().phase).toBe('revealing');

    session = newSession();
    session.open();
    expect(session.state()).toMatchObject({
      phase: 'idle',
      balance: 15,
      board: resultBoard,
      latestResult: result,
      storageNotice: false,
    });
    expect(calculator).toHaveBeenCalledTimes(1);
  });

  const invalidSnapshots = [
    '{',
    JSON.stringify({ version: 2, balance: 10, latestResult: null }),
    JSON.stringify({ version: 1, balance: -1, latestResult: null }),
    JSON.stringify({ version: 1, balance: 10 }),
    ...[
      { board: [resultBoard[0]], creditsCharged: 5, creditsAwarded: 0 },
      { board: makeBoard('unknown'), creditsCharged: 5, creditsAwarded: 0 },
      { board: resultBoard, creditsCharged: 0, creditsAwarded: 0 },
      { board: resultBoard, creditsCharged: 5, creditsAwarded: 0.5 },
    ].map((latestResult) => JSON.stringify({ version: 1, balance: 10, latestResult })),
  ];

  it.each(invalidSnapshots)('starts fresh for invalid saved data (case %#)', (snapshot) => {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, snapshot);
    session.open();
    expect(session.state()).toMatchObject({
      phase: 'idle',
      balance: 20,
      board: initialBoard,
      latestResult: null,
      storageNotice: false,
    });
  });

  it('continues in memory when accessing storage throws', () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    session.open();
    expect(session.state()).toMatchObject({ balance: 20, storageNotice: true });
    expect(session.spin()).toMatchObject({ ok: true });
    expect(session.state()).toMatchObject({ balance: 15, storageNotice: true });
  });

  it('keeps the settled spin and reset when writes fail and reports a sticky notice', () => {
    save({ version: 1, balance: 10, latestResult: null });
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    session.open();
    expect(session.state().storageNotice).toBe(false);
    const { revealToken, result } = settledSpin();
    expect(session.state()).toMatchObject({
      balance: 5,
      latestResult: result,
      storageNotice: true,
    });
    session.finishReveal(revealToken);
    expect(session.reset()).toMatchObject({ ok: true });
    expect(session.state()).toMatchObject({ balance: 20, latestResult: null, storageNotice: true });
    expect(saved()).toBe(JSON.stringify({ version: 1, balance: 10, latestResult: null }));

    write.mockRestore();
    session.reset();
    expect(saved()).toBe(JSON.stringify({ version: 1, balance: 20, latestResult: null }));
    expect(session.state().storageNotice).toBe(true);
  });
});
