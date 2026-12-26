import { Component, input } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { App } from './app';
import { appConfig } from './app.config';
import { BoardView } from './game/board-view';
import { type Board, SESSION_STORAGE_KEY } from './game/game-session.model';
import { gameDefinition, type WinningRow } from './game/spin-rules';

@Component({ selector: 'app-board-view', template: '' })
class TestBoardView {
  readonly board = input.required<Board>();
  readonly winningRows = input<readonly WinningRow[]>([]);
  readonly status = () => 'ready';
  readonly reveal = vi.fn<(result: Board) => Promise<void>>().mockResolvedValue(undefined);
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: appConfig.providers,
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1 img')?.getAttribute('alt')).toBe('Slot Inki');
  });
});

describe('Spin rules and credits', () => {
  const { startingBoard, symbolIds } = gameDefinition;
  const winningBoard: Board = [
    ['K', 'K', 'K', 'Q', 'K'],
    ['☾', '☾', '☾', '☾', 'Q'],
    ...startingBoard.slice(2),
  ];

  let fixture: ComponentFixture<App>;
  let root: HTMLElement;

  function button(label: string) {
    const matches = Array.from(root.querySelectorAll('button'));
    const control = matches.find((element) => element.textContent.trim() === label);
    if (!control) throw new Error(`Missing ${label} button`);
    return control;
  }

  function boardView(): TestBoardView {
    return fixture.debugElement.query(By.directive(TestBoardView)).componentInstance;
  }

  const balance = () => root.querySelector('.credits strong')?.textContent.trim();
  const status = () => root.querySelector('[role="status"]')?.textContent.trim();

  async function click(label: string) {
    button(label).click();
    await fixture.whenStable();
  }

  async function spin(board: Board) {
    const random = vi.spyOn(Math, 'random');
    for (const symbol of board.flat()) {
      random.mockReturnValueOnce((symbolIds.indexOf(symbol) + 0.5) / symbolIds.length);
    }
    try {
      button('Spin').click();
    } finally {
      random.mockRestore();
    }
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: appConfig.providers })
      .overrideComponent(App, {
        remove: { imports: [BoardView] },
        add: { imports: [TestBoardView] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(App);
    root = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
  });

  it('AC-1 exposes the current paytable as a disclosure on the game screen', async () => {
    expect(root.querySelector('[aria-controls="paytable"]')).toBeNull();
    await click('Play');

    const paytable = root.querySelector<HTMLElement>('#paytable')!;
    expect(paytable.hidden).toBe(true);
    expect(button('Paytable').getAttribute('aria-expanded')).toBe('false');
    expect(button('Paytable').getAttribute('aria-controls')).toBe(paytable.id);

    await click('Paytable');
    expect(paytable.hidden).toBe(false);
    expect(button('Paytable').getAttribute('aria-expanded')).toBe('true');
    expect(paytable.textContent).toContain('Each spin costs 5 credits');
    expect(paytable.textContent).toContain('starting from the left edge');
    expect(paytable.textContent).toContain('Awards from all winning rows add together');
    expect(
      Array.from(paytable.querySelectorAll('tbody tr'), (row) =>
        Array.from(row.querySelectorAll('td'), (cell) => cell.textContent.trim()),
      ),
    ).toEqual([
      ['3', '40'],
      ['4', '150'],
      ['5', '400'],
    ]);

    await click('Paytable');
    expect(paytable.hidden).toBe(true);
    expect(button('Paytable').getAttribute('aria-expanded')).toBe('false');
    expect(balance()).toBe('100');
    expect(boardView().board()).toEqual(startingBoard);
  });

  it('AC-3 and AC-4 publish the win and paid rows only after the reveal', async () => {
    await click('Play');
    const renderer = boardView();
    let finishReveal!: () => void;
    const reveal = new Promise<void>((resolve) => {
      finishReveal = resolve;
    });
    renderer.reveal.mockReturnValueOnce(reveal);

    await spin(winningBoard);
    expect(status()).toContain('Revealing result');
    expect(balance()).toBe('100');
    expect(renderer.winningRows()).toEqual([]);
    expect(button('Spin').disabled).toBe(true);
    expect(button('Reset').disabled).toBe(true);

    finishReveal();
    await reveal;
    await fixture.whenStable();
    expect(status()).toBe('Won 190 credits.');
    expect(balance()).toBe('285');
    expect(renderer.board()).toEqual(winningBoard);
    expect(renderer.winningRows()).toEqual([
      { rowIndex: 0, length: 3 },
      { rowIndex: 1, length: 4 },
    ]);
    expect(button('Spin').disabled).toBe(false);
    expect(button('Reset').disabled).toBe(false);
  });

  it('AC-2, AC-3 and AC-4 allow a final spin at exactly five credits and reset from zero', async () => {
    window.sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ version: 1, balance: 5, latestResult: null }),
    );
    await click('Play');
    expect(button('Spin').disabled).toBe(false);

    await spin(startingBoard);
    expect(balance()).toBe('0');
    expect(status()).toContain('No win');
    expect(status()).toContain('Not enough credits');
    expect(boardView().winningRows()).toEqual([]);
    expect(button('Spin').disabled).toBe(true);
    expect(button('Reset').disabled).toBe(false);

    await click('Reset');
    expect(balance()).toBe('100');
    expect(status()).toBe('Credits and board reset.');
    expect(boardView().board()).toEqual(startingBoard);
    expect(button('Spin').disabled).toBe(false);
  });

  it('AC-5 restores a legacy loss without paying or highlighting its winning pattern', async () => {
    const snapshot = JSON.stringify({
      version: 1,
      balance: 99,
      latestResult: { board: winningBoard, creditsCharged: 1, creditsAwarded: 0 },
    });
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, snapshot);

    await click('Play');
    expect(balance()).toBe('99');
    expect(status()).toBe('No win.');
    expect(boardView().board()).toEqual(winningBoard);
    expect(boardView().winningRows()).toEqual([]);
    expect(boardView().reveal).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem(SESSION_STORAGE_KEY)).toBe(snapshot);
  });

  it('AC-6 publishes the committed result when the renderer rejects the reveal', async () => {
    await click('Play');
    boardView().reveal.mockRejectedValueOnce(new Error('Renderer stopped'));

    await spin(winningBoard);
    expect(status()).toBe('Won 190 credits.');
    expect(balance()).toBe('285');
    expect(button('Spin').disabled).toBe(false);
    expect(button('Reset').disabled).toBe(false);
  });
});
