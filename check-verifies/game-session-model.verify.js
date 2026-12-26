// Run against npm start in a fresh Playwright CLI browser session.
// playwright-cli -s=slot-session-verify open http://localhost:4200/ --browser=chrome
// playwright-cli -s=slot-session-verify run-code --filename=check-verifies/game-session-model.verify.js
// playwright-cli -s=slot-session-verify close
// The check clears or replaces the app's saved session in that browser tab.
async function verifyGameSessionModel(page) {
  const key = 'slot-inki:game-session';
  const button = (name) => page.getByRole('button', { name, exact: true });
  const status = page.locator('#spin-status');
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const equal = (actual, expected, message) =>
    assert(
      JSON.stringify(actual) === JSON.stringify(expected),
      message + ': ' + JSON.stringify(actual),
    );
  const state = () =>
    page.evaluate(() => ng.getComponent(document.querySelector('app-root')).session.state());
  const saved = () => page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)), key);
  const shot = (name) =>
    page.screenshot({ path: `__screenshots__/check-verifies/game-session-model/${name}.png` });
  const play = async () => {
    await button('Play').click();
    await page.waitForFunction(
      () => {
        const status = document.querySelector('#spin-status')?.textContent;
        return status && !status.includes('Loading board');
      },
      null,
      { timeout: 10000 },
    );
    assert(!(await status.innerText()).includes('could not load'), 'PixiJS board failed');
    assert(await page.locator('canvas').isVisible(), 'Board canvas missing');
  };
  const spin = () => button('Spin').click();
  const useLoss = () =>
    page.evaluate(() => {
      const session = ng.getComponent(document.querySelector('app-root')).session;
      const calculate = session.calculateSpin;
      session.calculateSpin = () => {
        session.calculateSpin = calculate;
        return { board: session.state().board, creditsAwarded: 0 };
      };
    });
  const ready = () =>
    page.waitForFunction(() =>
      [...document.querySelectorAll('button')].some(
        (button) => button.textContent.trim() === 'Spin' && !button.disabled,
      ),
    );
  const revealing = () =>
    page.waitForFunction(
      () => document.querySelector('#spin-status')?.textContent.includes('Revealing result'),
      null,
      { timeout: 3000 },
    );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate((key) => sessionStorage.removeItem(key), key);
  await page.reload();
  const fresh = await (async () => {
    await play();
    const value = await state();
    equal([value.phase, value.balance, value.latestResult], ['idle', 100, null], 'Fresh state');
    equal(
      value.board,
      [
        ['✦', 'K', '◆', 'A', '☾'],
        ['Q', '☾', '10', '◆', 'J'],
        ['◆', 'A', '✦', 'K', '10'],
        ['J', '◆', 'Q', '☾', 'A'],
        ['10', '✦', 'K', 'J', '◆'],
      ],
      'Fixed board',
    );
    await shot('fresh');
    return value;
  })();

  await page.evaluate((key) => {
    const app = ng.getComponent(document.querySelector('app-root'));
    const boardView = ng.getComponent(document.querySelector('app-board-view'));
    const reveal = boardView.reveal.bind(boardView);
    const write = Storage.prototype.setItem;
    window.verify = { writes: 0 };
    Storage.prototype.setItem = function (name, value) {
      if (name === key) window.verify.writes++;
      return write.call(this, name, value);
    };
    boardView.reveal = function (board) {
      window.verify.atReveal = JSON.parse(sessionStorage.getItem(key));
      window.verify.oldToken = app.session.activeSession().revealToken;
      return reveal(board);
    };
  }, key);
  await useLoss();
  await spin();
  await revealing();
  assert(
    (await button('Spin').isDisabled()) && (await button('Reset').isDisabled()),
    'Reveal locks both buttons',
  );
  const loss = await saved();
  const beforeReveal = await page.evaluate(() => ({
    snapshot: window.verify.atReveal,
    writes: window.verify.writes,
  }));
  equal(beforeReveal, { snapshot: loss, writes: 1 }, 'Snapshot written once before reveal');
  equal(
    [loss.balance, loss.latestResult.creditsCharged, loss.latestResult.creditsAwarded],
    [95, 5, 0],
    'Fixture loss',
  );
  assert(
    loss.latestResult.board.length === 5 &&
      loss.latestResult.board.every((row) => row.length === 5),
    'Result is 5 by 5',
  );
  await shot('revealing');
  await ready();
  equal((await state()).phase, 'idle', 'Normal reveal released lock');
  equal(await saved(), loss, 'Normal reveal did not write again');
  await button('Back').click();
  await play();
  equal((await state()).latestResult, loss.latestResult, 'Reentry retains result');
  equal((await state()).balance, 95, 'Reentry retains credits');
  console.log('AC-1 fixed board, 100 credits, null result, and reentry at 95 credits');

  await page.evaluate(() => {
    const app = ng.getComponent(document.querySelector('app-root'));
    app.session.calculateSpin = () => ({
      board: [
        ['K', 'K', 'K', 'A', 'J'],
        ...Array.from({ length: 4 }, () => ['K', 'A', 'Q', 'A', 'J']),
      ],
      creditsAwarded: 40,
    });
    const boardView = ng.getComponent(document.querySelector('app-board-view'));
    const reveal = boardView.reveal.bind(boardView);
    boardView.reveal = function (board) {
      window.verify.winAtReveal = JSON.parse(sessionStorage.getItem('slot-inki:game-session'));
      return reveal(board);
    };
  });
  await spin();
  await revealing();
  const win = await saved();
  equal(
    [win.balance, win.latestResult.creditsCharged, win.latestResult.creditsAwarded],
    [130, 5, 40],
    'Fixture win',
  );
  equal(
    await page.evaluate(() => [window.verify.winAtReveal, window.verify.writes]),
    [win, 2],
    'Win saved exactly once before reveal',
  );
  console.log('AC-2 loss 100 → 95 and fixture win 95 → 130, each saved once before PixiJS reveal');
  const stale = await page.evaluate(() => {
    const session = ng.getComponent(document.querySelector('app-root')).session;
    session.finishReveal(window.verify.oldToken);
    return [session.state().phase, session.spin().reason, session.reset().reason];
  });
  equal(stale, ['revealing', 'busy', 'busy'], 'Stale completion and busy model actions');
  await button('Back').click();
  await play();
  await ready();
  equal([(await state()).phase, (await state()).balance], ['idle', 130], 'Back releases lock');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await spin();
  await ready();
  equal([(await state()).phase, (await state()).balance], ['idle', 165], 'Reduced motion skip');
  console.log(
    'AC-3 normal, interrupted, and skipped reveals release lock; stale callback leaves new reveal locked',
  );

  const beforeFailure = await state();
  await page.evaluate(() => {
    const session = ng.getComponent(document.querySelector('app-root')).session;
    const calculator = session.calculateSpin;
    session.calculateSpin = () => {
      session.calculateSpin = calculator;
      throw new Error('Verification calculator fixture');
    };
  });
  await spin();
  await page.getByText('Spin failed. Try again.').waitFor();
  equal(await state(), beforeFailure, 'Failure retained settled board, result, and credits');
  equal((await saved()).balance, 165, 'Failure retained saved balance');
  await spin();
  await ready();
  equal((await state()).balance, 200, 'Retry succeeds');
  await button('Reset').click();
  equal(await state(), fresh, 'Reset restores fresh state');
  equal(
    await saved(),
    { version: 1, balance: 100, latestResult: null },
    'Reset saves fresh snapshot',
  );
  await shot('reset');
  console.log('AC-5 reset restored fixed board and persisted 100 credits with a null result');

  await page.evaluate(() => {
    const boardView = ng.getComponent(document.querySelector('app-board-view'));
    const reveal = boardView.reveal;
    boardView.reveal = function () {
      boardView.reveal = reveal;
      throw new Error('Verification renderer setup fixture');
    };
  });
  await spin();
  await page.getByText('Won 40 credits.', { exact: true }).waitFor();
  await ready();
  equal(
    [(await state()).phase, (await state()).balance],
    ['idle', 135],
    'Throwing reveal setup releases lock after settlement',
  );

  await page.evaluate(
    (key) =>
      sessionStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          balance: 0,
          latestResult: null,
        }),
      ),
    key,
  );
  await page.reload();
  await play();
  assert(
    (await button('Spin').isDisabled()) && (await button('Reset').isEnabled()),
    'Low credit controls',
  );
  assert((await status.innerText()).includes('Not enough credits'), 'Low credit notice');
  await shot('low-credits');
  await button('Reset').click();
  await ready();
  console.log(
    'AC-4 zero credits disables Spin only; calculator failure preserved state and retry succeeded',
  );

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await spin();
  await revealing();
  equal((await state()).phase, 'revealing', 'Reload happens during reveal');
  const reloadSnapshot = await saved();
  await page.reload();
  await play();
  equal(
    await state(),
    {
      ...fresh,
      balance: reloadSnapshot.balance,
      board: reloadSnapshot.latestResult.board,
      latestResult: reloadSnapshot.latestResult,
    },
    'Reload restores settled result without reveal',
  );
  await shot('restored');
  for (const raw of [
    null,
    '{bad',
    JSON.stringify({ ...reloadSnapshot, version: 2 }),
    JSON.stringify({
      ...reloadSnapshot,
      latestResult: { ...reloadSnapshot.latestResult, board: [['K']] },
    }),
  ]) {
    await page.evaluate(
      ({ key, raw }) =>
        raw === null ? sessionStorage.removeItem(key) : sessionStorage.setItem(key, raw),
      { key, raw },
    );
    await page.reload();
    await play();
    equal(await state(), fresh, 'Invalid or missing snapshot starts fresh');
  }
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new Error('Verification storage write fixture');
      return write.call(this, name, value);
    };
  }, key);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await useLoss();
  await spin();
  await page.getByText('Your progress may be lost if you reload.').waitFor();
  equal(
    [(await state()).balance, (await state()).storageNotice],
    [95, true],
    'Write failure preserves settled state',
  );
  await button('Reset').click();
  equal(
    [(await state()).balance, (await state()).latestResult],
    [100, null],
    'Write failure preserves reset',
  );
  await page.reload();
  await page.evaluate(() =>
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('Verification storage fixture');
      },
    }),
  );
  await play();
  assert(
    await page.getByText('Your progress may be lost if you reload.').isVisible(),
    'Storage failure notice',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await useLoss();
  await spin();
  await ready();
  equal(
    [(await state()).balance, (await state()).storageNotice],
    [95, true],
    'Storage failure allows in-memory spin',
  );
  await shot('storage-notice');
  equal(errors, [], 'Browser uncaught errors');
  console.log(
    'AC-6 reload restored settled result; missing, malformed, unsupported snapshots fell back; unavailable storage still allowed play',
  );
  return 'AC-1 through AC-6 exercised in the running Angular app';
}
