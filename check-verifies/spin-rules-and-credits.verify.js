// Run against npm start in a fresh Playwright CLI browser session.
// playwright-cli -s=slot-spin-verify open http://localhost:4200/ --browser=chrome
// playwright-cli -s=slot-spin-verify run-code --filename=check-verifies/spin-rules-and-credits.verify.js
// playwright-cli -s=slot-spin-verify close
// The check replaces the game's saved session in that browser tab.
async (page) => {
  const key = 'slot-inki:game-session';
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const equal = (actual, expected, label) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(label + ': ' + JSON.stringify(actual) + ' expected ' + JSON.stringify(expected));
    }
  };
  const button = name => page.getByRole('button', {name, exact: true});
  const status = page.locator('#spin-status');
  const waitText = text => page.waitForFunction(t => document.querySelector('#spin-status')?.textContent.includes(t), text, {timeout: 5000});
  const credits = async () => Number(await page.locator('.credits strong').innerText());
  const shot = name =>
    page.screenshot({path: `__screenshots__/check-verifies/spin-rules-and-credits/${name}.png`});
  const ready = () => page.waitForFunction(() => {
    const element = document.querySelector('app-board-view');
    return element && ng.getComponent(element)?.status() === 'ready';
  });
  const play = async () => { await button('Play').click(); await ready(); };
  const start = [
    ['✦', 'K', '◆', 'A', '☾'], ['Q', '☾', '10', '◆', 'J'],
    ['◆', 'A', '✦', 'K', '10'], ['J', '◆', 'Q', '☾', 'A'], ['10', '✦', 'K', 'J', '◆'],
  ];
  const loss = [['K', 'A', 'A', 'A', 'A'], ['◆', '◆', 'Q', '◆', '◆'], ...start.slice(2)];
  const three = ['K', 'K', 'K', 'Q', 'K'];
  const four = ['☾', '☾', '☾', '☾', 'Q'];
  const five = ['J', 'J', 'J', 'J', 'J'];
  const win = [three, four, ...loss.slice(2)];
  const saved = () => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)), key);
  const load = async snapshot => {
    await page.evaluate(({key, snapshot}) => {
      if (snapshot === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(snapshot));
    }, {key, snapshot});
    await page.reload();
  };
  const fixture = (board, nearUpper = false) => page.evaluate(({expected, nearUpper}) => {
    const app = ng.getComponent(document.querySelector('app-root'));
    const session = app.session;
    const original = window.baseCalculator ??= session.calculateSpin;
    const catalog = app.definition.symbolIds;
    session.calculateSpin = (...args) => {
      const random = Math.random;
      const draws = expected.flat().map(id => (catalog.indexOf(id) + (nearUpper ? 0.99999 : 0)) / 8);
      let samples = 0;
      Math.random = () => draws[samples++];
      try { return original(...args); }
      finally {
        Math.random = random;
        window.samples = samples;
      }
    };
  }, {expected: board, nearUpper});
  const assertFresh = async () => {
    await page.waitForFunction(() => document.querySelector('.credits strong')?.textContent.trim() === '100', null, {timeout: 5000});
    equal(await credits(), 100, 'fresh balance');
    const view = await page.evaluate(() => {
      const board = ng.getComponent(document.querySelector('app-board-view'));
      return [board.board(), board.winningRows()];
    });
    equal(view, [start, []], 'fresh board and highlights');
  };
  const rendererOutlines = () => page.evaluate(() => {
    const board = ng.getComponent(document.querySelector('app-board-view'));
    const graphics = board.renderer().app.stage.getChildByLabel('winning-outlines');
    const positions = graphics?.context?.instructions?.map(i => {
      const data = i.data.path.instructions.at(-1).data;
      return data.slice(0, 2);
    }) ?? [];
    return positions.filter((position, index) => index % 2 === 0)
      .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  });
  const winAnimating = () => page.evaluate(() => Boolean(
    ng.getComponent(document.querySelector('app-board-view')).boardLayout.wins.animating));
  const snapshot = (board, amount, balance, charge = 5) =>
    ({version: 1, balance, latestResult: {board, creditsCharged: charge, creditsAwarded: amount}});
  const hold = () => page.evaluate(() => {
    const view = ng.getComponent(document.querySelector('app-board-view'));
    view.reveal = () => new Promise(resolve => window.releaseReveal = resolve);
  });
  await load(null);
  equal(await button('Paytable').count(), 0, 'intro paytable absent');
  await play();
  await assertFresh();
  const paytable = button('Paytable');
  equal(await paytable.getAttribute('aria-expanded'), 'false', 'disclosure initial');
  await paytable.focus();
  await page.keyboard.press('Enter');
  await page.locator('button[aria-controls="paytable"][aria-expanded="true"]').waitFor();
  equal(await paytable.getAttribute('aria-expanded'), 'true', 'disclosure keyboard open');
  const panel = page.getByRole('region', {name: 'Paytable'});
  const rules = await panel.innerText();
  equal(['5 credits', 'left edge', 'longest match', 'add together'].every(t => rules.includes(t)), true, 'paytable rules');
  equal(await panel.locator('tbody tr').evaluateAll(rows => rows.map(row => [...row.cells].map(cell => cell.textContent.trim()))), [['3','40'],['4','150'],['5','400']], 'paytable values');
  equal(await page.locator('canvas').isVisible(), true, 'board visible with paytable');
  equal(await credits(), 100, 'paytable leaves credits');
  await shot('paytable');
  await page.keyboard.press('Space');
  await panel.waitFor({state: 'hidden'});
  equal(await panel.isVisible(), false, 'keyboard close');
  await paytable.click();
  await panel.waitFor();
  equal(await panel.isVisible(), true, 'pointer open');
  await paytable.click();
  await panel.waitFor({state: 'hidden'});
  equal(await panel.isVisible(), false, 'pointer close');
  console.log('AC-1: keyboard and pointer disclosure, visible board, 5 cost and 40/150/400 awards');

  await page.emulateMedia({reducedMotion: 'no-preference'});
  await fixture(win);
  await button('Spin').click();
  await waitText('Revealing result');
  equal(await credits(), 100, 'held balance');
  equal(await button('Spin').isDisabled(), true, 'locked spin');
  equal(await button('Reset').isDisabled(), true, 'locked reset');
  equal(await saved(), snapshot(win, 190, 285), 'win committed before reveal');
  await page.evaluate(() => {
    for (const control of document.querySelectorAll('.tray .actions button')) control.click();
  });
  await shot('reveal');
  await waitText('Won 190 credits');
  equal(await credits(), 285, 'combined win balance');
  equal(await saved(), snapshot(win, 190, 285), 'one final settlement');
  equal(await page.getByRole('status').count(), 1, 'result has status role with implicit polite live behavior');
  equal(await rendererOutlines(), [[3,3],[103,3],[203,3],[3,103],[103,103],[203,103],[303,103]], 'actual canvas outline positions');
  equal(await winAnimating(), true, 'winning symbols and splashes animate');
  await shot('combined-win');
  await button('Reset').click();
  await assertFresh();
  equal(await rendererOutlines(), [], 'reset removes outlines');
  equal(await winAnimating(), false, 'reset cancels win animation');
  equal((await saved()).latestResult, null, 'reset removes prior result');

  await page.emulateMedia({reducedMotion: 'reduce'});
  const catalogBoard = Array.from({length: 5}, (_, r) =>
    Array.from({length: 5}, (_, c) => ['✦','K','◆','A','☾','Q','10','J'][(r*5+c)%8]));
  for (const [board, award, upper] of [
    [loss, 0, false], [[three, ...loss.slice(1)], 40, false],
    [[four, ...loss.slice(1)], 150, false], [[five, ...loss.slice(1)], 400, false],
    [catalogBoard, 0, false], [catalogBoard, 0, true],
  ]) {
    await button('Reset').click();
    await waitText('Credits and board reset');
    await fixture(board, upper);
    await button('Spin').click();
    await waitText(award ? 'Won ' + award + ' credits' : 'No win');
    equal(await saved(), snapshot(board, award, 95 + award), 'fixed production draw and payout');
    equal(await credits(), 95 + award, 'fixture balance');
    equal(await page.evaluate(() => window.samples), 25, 'one draw per cell');
    if (!award) equal(await rendererOutlines(), [], 'loss no canvas outlines');
    equal(await winAnimating(), false, 'reduced motion skips win animation');
  }
  await shot('loss');
  console.log('AC-2/3: 25 draws per spin, both ends of all eight symbol buckets, fixture payouts 0/40/150/400, combined 190 and balance 285, seven exact canvas outlines');

  await load({version: 1, balance: 5, latestResult: null});
  await play();
  await fixture(loss);
  await button('Spin').click();
  await waitText('Not enough credits');
  equal(await credits(), 0, 'final spin with exact cost');
  equal(await button('Spin').isDisabled(), true, 'low credit spin disabled');
  equal(await button('Reset').isEnabled(), true, 'low credit reset enabled');
  await shot('zero-credits');
  await button('Reset').click();
  await assertFresh();
  console.log('AC-4: locked both controls during a live reveal, final 5-credit spin, recovery from 0, idle reset with credits');

  await page.emulateMedia({reducedMotion: 'no-preference'});
  await fixture(win);
  await hold();
  await button('Spin').click();
  await waitText('Revealing result');
  await page.reload();
  await play();
  await waitText('Won 190 credits');
  equal(await credits(), 285, 'reload win balance');
  equal(await saved(), snapshot(win, 190, 285), 'reload does not double settle');
  equal((await rendererOutlines()).length, 7, 'reload restores highlights');
  await shot('reload-win');
  const legacy = snapshot(win, 0, 99, 1);
  await load(legacy);
  await play();
  await waitText('No win');
  equal(await credits(), 99, 'legacy balance');
  equal(await saved(), legacy, 'legacy charge and award preserved');
  equal(await rendererOutlines(), [], 'legacy board does not highlight');
  await shot('legacy-loss');
  console.log('AC-5: reloaded a committed win mid reveal, legacy 1-credit zero-award result stays a loss');

  await page.evaluate(() => {
    const session = ng.getComponent(document.querySelector('app-root')).session;
    window.baseCalculator = session.calculateSpin;
    session.calculateSpin = () => { throw new Error('forced calculator failure'); };
  });
  await button('Spin').click();
  await waitText('Spin failed');
  equal(await saved(), legacy, 'failed calculation preserves snapshot');
  equal(await credits(), 99, 'failed calculation preserves displayed balance');
  equal((await status.innerText()).includes('No win'), true, 'failed calculation preserves displayed result');
  await shot('calculation-error');
  await fixture(win);
  await page.evaluate(() => {
    ng.getComponent(document.querySelector('app-board-view')).reveal = () => Promise.reject(new Error('forced reveal failure'));
  });
  await button('Spin').click();
  await waitText('Won 190 credits');
  equal(await credits(), 284, 'rejected render still publishes win');
  equal(await button('Spin').isEnabled(), true, 'controls released after rejected render');
  await fixture(loss);
  await hold();
  await button('Spin').click();
  await waitText('Revealing result');
  await page.evaluate(() => window.releaseOldReveal = window.releaseReveal);
  await button('Back').click();
  await play();
  await waitText('No win');
  equal(await credits(), 279, 'reentry settles interrupted reveal');
  await fixture(win);
  await hold();
  await button('Spin').click();
  await waitText('Revealing result');
  await page.evaluate(async () => { window.releaseOldReveal(); await new Promise(resolve => requestAnimationFrame(resolve)); });
  equal(await button('Spin').isDisabled(), true, 'stale completion cannot unlock new spin');
  equal(await credits(), 279, 'stale completion cannot publish new balance');
  await page.evaluate(() => window.releaseReveal());
  await waitText('Won 190 credits');
  equal(await credits(), 464, 'only matching completion publishes win');
  equal(errors, [], 'browser errors');
  console.log('AC-6: calculation failure, rejected and skipped reveal, Back interruption and stale completion verified; zero browser errors');
}
