import { expect, test, type Page } from '@playwright/test';

/*
 * E2E short runs per design.md §12.2, executed against the DEV server with
 * the test-mode hook (`?test=1`): a silent fake audio engine records every
 * playback order on `window.__earTrainingTestAdapter.playedOrders` (canonical
 * note strings, e.g. "Fis3") plus the stopPlayback counter (`stopCount`) so
 * flows are asserted audio-free and the target note is known deterministically.
 */

interface EarTrainingTestAdapter {
  playedOrders: string[][];
  stopCount: number;
}

const APP_URL = '/gehoerbildung/?test=1';
const FEEDBACK_CORRECT = 'Getroffen!';
const FEEDBACK_MISSED = 'Verfehlt – noch einmal versuchen';

async function readAdapter(page: Page): Promise<EarTrainingTestAdapter> {
  return page.evaluate(
    () =>
      (window as unknown as { __earTrainingTestAdapter?: EarTrainingTestAdapter })
        .__earTrainingTestAdapter ?? { playedOrders: [], stopCount: 0 },
  );
}

async function playedOrders(page: Page): Promise<string[][]> {
  return (await readAdapter(page)).playedOrders;
}

async function stopCount(page: Page): Promise<number> {
  return (await readAdapter(page)).stopCount;
}

async function lastOrder(page: Page): Promise<string[]> {
  const orders = await playedOrders(page);
  return orders[orders.length - 1] ?? [];
}

/** Reads the target note of the latest started round (first tone of the order). */
async function lastTarget(page: Page): Promise<string> {
  const order = await lastOrder(page);
  if (order.length === 0) {
    throw new Error('No playback order recorded — did the game start?');
  }
  return order[0];
}

/**
 * Starts a game with an active reference tone and returns [reference, target]:
 * the reference is the first slot of the order (REQ-071), so the target is the
 * second tone.
 */
async function startGameWithReference(page: Page, reference: string): Promise<string[]> {
  await page.selectOption('#reference-select', reference);
  await page.click('#game-start');
  const order = await lastOrder(page);
  if (order.length < 2) {
    throw new Error('Expected a [reference, target] order — is the reference active?');
  }
  return order;
}

/** Picks any rendered key whose note differs from the given one. */
async function otherNote(page: Page, notThis: string): Promise<string> {
  const notes = await page
    .locator('#keyboard [data-note]')
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-note') ?? ''));
  const candidate = notes.find((note) => note !== notThis);
  if (!candidate) {
    throw new Error('No alternative note found');
  }
  return candidate;
}

async function startGame(page: Page): Promise<string> {
  await page.click('#game-start');
  return lastTarget(page);
}

test.describe('keyboard rendering (REQ-010/012, REQ-062/063)', () => {
  test('renders 13 keys (8 white, 5 black) for F3–F4 with visible labels', async ({ page }) => {
    await page.goto(APP_URL);
    await expect(page.locator('#keyboard [data-note]')).toHaveCount(13);
    await expect(page.locator('#keyboard .key.white')).toHaveCount(8);
    await expect(page.locator('#keyboard .key.black')).toHaveCount(5);
    await expect(page.locator('[data-note="C4"] .key-label')).toHaveText('C4');
    await expect(page.locator('[data-note="Fis3"] .key-label')).toHaveText('Fis');
  });

  test('the label toggle hides and shows the key labels without persistence', async ({ page }) => {
    await page.goto(APP_URL);
    await page.locator('#labels-toggle').uncheck();
    await expect(page.locator('#keyboard')).toHaveClass(/hide-labels/);
    await expect(page.locator('[data-note="C4"] .key-label')).toBeHidden();
    await page.locator('#labels-toggle').check();
    await expect(page.locator('[data-note="C4"] .key-label')).toBeVisible();
  });
});

test.describe('game flow (REQ-040..047, A-10)', () => {
  test('start shows 0/1; wrong press keeps 0/1; correct retry reaches 0/2 (A-10)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#total-counter')).toHaveText('1');
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`);
    await expect(page.locator('#feedback')).toHaveText(FEEDBACK_MISSED);
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#total-counter')).toHaveText('1');
    await page.click(`[data-note="${target}"]`);
    await expect(page.locator('#feedback')).toHaveText(FEEDBACK_CORRECT);
    // The retry hit must NOT count as "richtig erkannt" (A-10, REQ-043 AC2).
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#total-counter')).toHaveText('2');
    // During an open round every key click records TWO orders (REQ-042,
    // Nutzerentscheid 2026-10-31): the pressed tone on pointerdown (Tastenton-
    // Priorität), the target replay on pointerup.
    const orders = await playedOrders(page);
    expect(orders.length).toBe(5);
    expect(orders.slice(0, 4)).toEqual([[target], [wrong], [target], [target]]);
    // The final release replays the NEW target of the follow-up round (≠ old).
    expect(orders[4]).toHaveLength(1);
    expect(orders[4][0]).not.toBe(target);
  });

  test('correct FIRST attempt counts as richtig erkannt (1/2)', async ({ page }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    await page.click(`[data-note="${target}"]`);
    await expect(page.locator('#feedback')).toHaveText(FEEDBACK_CORRECT);
    await expect(page.locator('#correct-counter')).toHaveText('1');
    await expect(page.locator('#total-counter')).toHaveText('2');
  });

  test('a long retry chain never promotes the round to richtig erkannt (A-10)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const wrong = await otherNote(page, target);
      await page.click(`[data-note="${wrong}"]`);
      await expect(page.locator('#total-counter')).toHaveText('1');
      await expect(page.locator('#correct-counter')).toHaveText('0');
    }
    await page.click(`[data-note="${target}"]`);
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#total-counter')).toHaveText('2');
  });
});

test.describe('game abort (REQ-064)', () => {
  test('the abort button is disabled in free play and enabled during a round (D1/D2)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await expect(page.locator('#game-abort')).toBeDisabled();
    await expect(page.locator('#game-abort')).toHaveText('Spiel abbrechen');
    await startGame(page);
    await expect(page.locator('#game-abort')).toBeEnabled();
  });

  test('aborting returns to free play: feedback cleared, counters stay, no new round (D3, AC3/AC5/AC6)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`); // wrong attempt → feedback shown
    await expect(page.locator('#feedback')).toHaveText(FEEDBACK_MISSED);
    await expect(page.locator('#total-counter')).toHaveText('1');
    await page.click('#game-abort');
    await expect(page.locator('#feedback')).toHaveText(''); // AC6
    await expect(page.locator('#total-counter')).toHaveText('1'); // AC5
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#game-abort')).toBeDisabled(); // back to free play
    // A subsequent key press plays in free play without restarting a game
    // (AC3): page.click = press + release → one order (press) + one stop
    // (release), no target replay, "insgesamt" stays.
    const ordersBefore = (await playedOrders(page)).length;
    await page.click(`[data-note="${wrong}"]`);
    expect((await playedOrders(page)).length).toBe(ordersBefore + 1);
    await expect(page.locator('#total-counter')).toHaveText('1');
    await expect(page.locator('#feedback')).toHaveText('');
  });

  test('during an open round a click still records [pressed note] then [target] (REQ-042/D9 regression)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`); // press + release while the round is open
    const orders = await playedOrders(page);
    expect(orders.slice(-2)).toEqual([[wrong], [target]]);
    await expect(page.locator('#game-abort')).toBeEnabled(); // round still open
  });
});

test.describe('range selection (REQ-030..032, A-11)', () => {
  test('changing the range during a round rebuilds and restarts the game', async ({ page }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`);
    await expect(page.locator('#total-counter')).toHaveText('1');
    await page.selectOption('#range-lower-select', 'C4'); // valid C4–F4 → intermediate restart
    await page.selectOption('#range-upper-select', 'C5'); // final range C4–C5
    await expect(page.locator('#keyboard [data-note]')).toHaveCount(13); // C4..C5
    await expect(page.locator('[data-note="C5"]')).toHaveCount(1);
    // A-11/REQ-032 AC2: reset + new game starts immediately.
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#total-counter')).toHaveText('1');
    await expect(page.locator('#feedback')).toHaveText('');
    await expect
      .poll(async () => (await playedOrders(page)).at(-1)?.[0])
      .toMatch(/^(C|Cis|D|Dis|E|F|Fis|G|Gis|A|Ais|H)4$|^C5$/);
  });

  test('an invalid selection is rejected with a message and the selects re-sync (REQ-031)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await startGame(page);
    // Selecting the lower bound equal to the upper one yields a one-tone range:
    // the selection is rejected (REQ-031 AC2) and the controls re-sync to the
    // still-active range (REQ-031 AC3). A reversed combination (AC1) can never
    // be built through the two selects — every intermediate state is validated;
    // the lowerAboveUpper case is covered at the validation layer (unit test).
    await page.selectOption('#range-lower-select', 'F4');
    await expect(page.locator('#messages')).toContainText(
      'Es müssen mindestens zwei verschiedene Töne gewählt werden',
    );
    await expect(page.locator('#range-lower-select')).toHaveValue('F3');
    await expect(page.locator('#range-upper-select')).toHaveValue('F4');
    await expect(page.locator('#keyboard [data-note]')).toHaveCount(13);
    await expect(page.locator('#total-counter')).toHaveText('1'); // game untouched
  });
});

test.describe('session model (REQ-035, REQ-056)', () => {
  test('reload resets counters to 0/0 and the range to F3–F4', async ({ page }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    await page.click(`[data-note="${target}"]`);
    await expect(page.locator('#total-counter')).toHaveText('2');
    await page.reload();
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#total-counter')).toHaveText('0');
    await expect(page.locator('#range-lower-select')).toHaveValue('F3');
    await expect(page.locator('#range-upper-select')).toHaveValue('F4');
    await expect(page.locator('#keyboard [data-note]')).toHaveCount(13);
  });

  test('the halftones toggle is session-only: a reload re-checks it (REQ-056, REQ-066 AC1)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await page.locator('#halftones-toggle').uncheck();
    await expect(page.locator('[data-note="Fis3"]')).toBeDisabled();
    await expect(page.locator('#keyboard [data-note]')).toHaveCount(13); // still rendered
    await page.reload();
    await expect(page.locator('#halftones-toggle')).toBeChecked(); // default state again
    await expect(page.locator('#keyboard [data-note]')).toHaveCount(13);
    await expect(page.locator('[data-note="Fis3"]')).toBeEnabled();
  });
});

test.describe('free play (REQ-011, REQ-022, REQ-047 AC1)', () => {
  test('plays tones before a game starts without touching the counters', async ({ page }) => {
    await page.goto(APP_URL);
    // page.click = press + release; in free play the release stops the tone
    // (stopCount, REQ-065) and adds NO order: one order per click.
    await page.click('[data-note="F3"]');
    await page.click('[data-note="A3"]');
    expect(await playedOrders(page)).toEqual([['F3'], ['A3']]);
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#total-counter')).toHaveText('0');
    await startGame(page);
    await expect(page.locator('#total-counter')).toHaveText('1');
  });
});

test.describe('free-play hold/release (REQ-065)', () => {
  test('hold plays exactly one order; the release stops without a new order (AC2/AC3, D8/D10)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const key = page.locator('#keyboard [data-note]').first();
    // Synthetic touch pointer id ≠ Chromium's real mouse pointer id.
    const touchInit = { pointerId: 42, pointerType: 'touch', button: 0, isPrimary: true };
    await key.dispatchEvent('pointerdown', touchInit);
    const ordersAfterPress = await playedOrders(page);
    expect(ordersAfterPress).toHaveLength(1);
    expect(ordersAfterPress[0]).toHaveLength(1);
    const stopsBefore = await stopCount(page);
    await key.dispatchEvent('pointerup', touchInit);
    expect(await stopCount(page)).toBe(stopsBefore + 1); // release stops the tone
    expect(await playedOrders(page)).toEqual(ordersAfterPress); // NO new order
  });
});

test.describe('pointer behaviour (REQ-013 AC2, REQ-042)', () => {
  test.use({ hasTouch: true });

  test('a touch press fires exactly one playback order; the release replays the target once', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const ordersBefore = (await playedOrders(page)).length;
    const key = page.locator('#keyboard [data-note]').first();
    // Synthetic touch pointer id ≠ Chromium's real mouse pointer id, so the
    // later page.click on the start button cannot collide with this contact.
    const touchInit = { pointerId: 42, pointerType: 'touch', button: 0, isPrimary: true };
    await key.dispatchEvent('pointerdown', touchInit);
    expect((await playedOrders(page)).length - ordersBefore).toBe(1);
    // The finger stays on the key: no repetition may fire.
    await page.waitForTimeout(500);
    expect((await playedOrders(page)).length - ordersBefore).toBe(1);
    // Game start opens a round: one more order (the first target).
    await page.click('#game-start');
    const target = await lastTarget(page);
    expect((await playedOrders(page)).length - ordersBefore).toBe(2);
    // Releasing the (last) held contact replays the target exactly once
    // (REQ-042, Nutzerentscheid 2026-10-31).
    await key.dispatchEvent('pointerup', touchInit);
    const orders = await playedOrders(page);
    expect(orders.length - ordersBefore).toBe(3);
    expect(orders[orders.length - 1]).toEqual([target]);
    // A second pointerup for the now-untracked pointer fires nothing.
    await key.dispatchEvent('pointerup', touchInit);
    expect((await playedOrders(page)).length - ordersBefore).toBe(3);
  });
});

test.describe('halftones toggle (REQ-066, E1–E5)', () => {
  const BLACKS = ['Fis3', 'Gis3', 'Ais3', 'Cis4', 'Dis4'];
  const WHITES = ['F3', 'G3', 'A3', 'H3', 'C4', 'D4', 'E4', 'F4'];

  test('default state: checkbox checked with the German label, all 13 keys enabled (AC1)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await expect(page.locator('#halftones-toggle')).toBeVisible();
    await expect(page.locator('#halftones-toggle')).toBeChecked();
    await expect(page.locator('#halftones-toggle-text')).toHaveText(
      'Halbe Noten (schwarze Tasten) einbeziehen',
    );
    await expect(page.locator('#keyboard [data-note]')).toHaveCount(13);
    await expect(page.locator('#keyboard .key-button:enabled')).toHaveCount(13);
  });

  test('unchecking disables and dims the black keys while whites stay playable (AC2/AC3)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await page.locator('#halftones-toggle').uncheck();
    // Strict per-note locators (`data-note` sits on the key button itself):
    // each black key must be disabled, and its key element dimmed via the
    // `deactivated` class while staying rendered (REQ-010 untouched).
    for (const note of BLACKS) {
      await expect(page.locator(`[data-note="${note}"]`)).toBeDisabled();
      await expect(page.locator(`li.key:has([data-note="${note}"])`)).toHaveClass(/deactivated/);
    }
    for (const note of WHITES) {
      await expect(page.locator(`[data-note="${note}"]`)).toBeEnabled();
    }
    // A white key still plays in free play (AC2): press + release → one order.
    const ordersBefore = (await playedOrders(page)).length;
    await page.click('[data-note="G3"]');
    expect((await playedOrders(page)).length).toBe(ordersBefore + 1);
  });

  test('an interaction attempt on a deactivated black key records no playback order (AC3)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await page.locator('#halftones-toggle').uncheck();
    const ordersBefore = (await playedOrders(page)).length;
    const stopsBefore = await stopCount(page);
    // Native disabled elements dispatch no pointer events — page.mouse.click
    // at the key's bounding-box center is a REAL interaction attempt without
    // bypassing the disabled gating (dispatchEvent would bypass it and
    // page.click would time out on actionability).
    const blackKey = page.locator('[data-note="Fis3"]');
    const box = await blackKey.boundingBox();
    if (!box) {
      throw new Error('Black key not rendered');
    }
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect((await playedOrders(page)).length).toBe(ordersBefore);
    expect(await stopCount(page)).toBe(stopsBefore);
    // No reaction at all (AC3): in particular no REQ-020 message, whose
    // "file missing" cause would be untruthful for a deselected key.
    await expect(page.locator('#messages')).toHaveText('');
  });

  test('toggling mid-round ends the game and starts a new one with the filtered pool (AC4, E4)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`);
    await expect(page.locator('#feedback')).toHaveText(FEEDBACK_MISSED);
    await page.locator('#halftones-toggle').uncheck();
    await expect(page.locator('#feedback')).toHaveText(''); // return to free play cleared it
    await expect(page.locator('#total-counter')).toHaveText('1'); // reset + new round (A-11)
    for (const note of BLACKS) {
      await expect(page.locator(`[data-note="${note}"]`)).toBeDisabled();
    }
    await expect(page.locator('#game-abort')).toBeEnabled(); // new round is open
    // The new target comes from the adapter (never hardcode the seeded
    // sequence) and must be one of the eight whites.
    const lastOrder = (await playedOrders(page)).at(-1) ?? [];
    expect(lastOrder[0]).toMatch(/^(F3|G3|A3|H3|C4|D4|E4|F4)$/);
  });

  test('re-checking re-enables the black keys (AC1)', async ({ page }) => {
    await page.goto(APP_URL);
    await page.locator('#halftones-toggle').uncheck();
    for (const note of BLACKS) {
      await expect(page.locator(`[data-note="${note}"]`)).toBeDisabled();
    }
    await page.locator('#halftones-toggle').check();
    for (const note of BLACKS) {
      await expect(page.locator(`[data-note="${note}"]`)).toBeEnabled();
    }
    await expect(page.locator('li.key:has([data-note="Fis3"])')).not.toHaveClass(/deactivated/);
  });
});

test.describe('reference tone (REQ-071, H1–H3)', () => {
  test('default state: "Kein Referenzton" selected, target orders stay single-note (AC1, H2)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await expect(page.locator('#reference-label')).toHaveText('Referenzton');
    await expect(page.locator('#reference-select')).toHaveValue('');
    await expect(page.locator('#reference-select option')).toHaveCount(26); // none + F3..F5
    await expect(page.locator('#reference-select option[value="G4"]')).toBeDisabled(); // outside F3–F4
    await expect(page.locator('#reference-select option[value="G3"]')).toBeEnabled();
    await startGame(page);
    const order = await lastOrder(page);
    expect(order).toHaveLength(1); // no reference → unchanged target order
  });

  test('an active reference precedes the target on start and release replay (AC2, H1)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const [reference, target] = await startGameWithReference(page, 'G3');
    expect(reference).toBe('G3');
    expect(await lastOrder(page)).toEqual(['G3', target]);
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`); // press + release during the round
    const orders = await playedOrders(page);
    // The press stays single-note; the release replay keeps the reference.
    expect(orders.at(-2)).toEqual([wrong]);
    expect(orders.at(-1)).toEqual(['G3', target]);
  });

  test('free-play presses are never preceded by the reference (H1)', async ({ page }) => {
    await page.goto(APP_URL);
    await page.selectOption('#reference-select', 'G3');
    await page.click('[data-note="A3"]');
    const orders = await playedOrders(page);
    expect(orders).toEqual([['A3']]);
  });

  test('changing the reference mid-round affects the next replay without touching counters (AC4)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    await expect(page.locator('#total-counter')).toHaveText('1');
    await page.selectOption('#reference-select', 'A3');
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`);
    const orders = await playedOrders(page);
    expect(orders.at(-1)).toEqual(['A3', target]); // the replay uses the NEW reference
    await expect(page.locator('#total-counter')).toHaveText('1'); // unchanged
    await expect(page.locator('#game-abort')).toBeEnabled(); // round still open
  });

  test('a range change that excludes the reference re-syncs the select to none (AC5, H3)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await page.selectOption('#reference-select', 'G3');
    await page.selectOption('#range-lower-select', 'C4');
    await page.selectOption('#range-upper-select', 'C5'); // C4–C5: G3 outside
    await expect(page.locator('#reference-select')).toHaveValue('');
    await startGame(page);
    expect(await lastOrder(page)).toHaveLength(1); // pruned reference → single-note order
  });

  test('deselecting the halftones prunes a black-key reference (AC5)', async ({ page }) => {
    await page.goto(APP_URL);
    await page.selectOption('#reference-select', 'Cis4');
    await expect(page.locator('#reference-select')).toHaveValue('Cis4');
    await page.locator('#halftones-toggle').uncheck();
    await expect(page.locator('#reference-select')).toHaveValue('');
    await expect(page.locator('#reference-select option[value="Cis4"]')).toBeDisabled();
  });

  test('the reference selection is session-only: a reload resets it (AC1, REQ-056)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await page.selectOption('#reference-select', 'G3');
    await expect(page.locator('#reference-select')).toHaveValue('G3');
    await page.reload();
    await expect(page.locator('#reference-select')).toHaveValue('');
  });
});

test.describe('statistics view (REQ-067, E11)', () => {
  test('the statistics button opens the view; the back button returns (AC1)', async ({ page }) => {
    await page.goto(APP_URL);
    await expect(page.locator('#statistics-toggle')).toHaveText('Statistik');
    await expect(page.locator('#statistics-view')).toBeHidden();
    await page.click('#statistics-toggle');
    await expect(page.locator('#statistics-view')).toBeVisible();
    await expect(page.locator('#statistics-title')).toHaveText('Statistik');
    await expect(page.locator('#statistics-back')).toHaveText('Zurück');
    await expect(page.locator('#header')).toBeHidden(); // main view hidden, still rendered
    await page.click('#statistics-back');
    await expect(page.locator('#statistics-view')).toBeHidden();
    await expect(page.locator('#header')).toBeVisible();
  });

  test('opening/closing leaves an open round untouched (session invariance, AC2)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    const wrong = await otherNote(page, target);
    await page.click(`[data-note="${wrong}"]`);
    await expect(page.locator('#feedback')).toHaveText(FEEDBACK_MISSED);
    await expect(page.locator('#total-counter')).toHaveText('1');
    await page.click('#statistics-toggle');
    await expect(page.locator('#statistics-view')).toBeVisible();
    await page.click('#statistics-back');
    await expect(page.locator('#feedback')).toHaveText(FEEDBACK_MISSED); // round still open
    await expect(page.locator('#total-counter')).toHaveText('1');
    await expect(page.locator('#correct-counter')).toHaveText('0');
    await expect(page.locator('#game-abort')).toBeEnabled(); // round open (AC2)
  });
});

test.describe('bar chart and persistence (REQ-068/069)', () => {
  test('the empty history shows the German empty state instead of a chart (AC4, F7)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    await page.click('#statistics-toggle');
    await expect(page.locator('#statistics-empty')).toBeVisible();
    await expect(page.locator('#statistics-chart')).toBeHidden();
  });

  test('played rounds render one day group with two bars and a German label (AC1)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page); // roundStarted → total 1
    await page.click(`[data-note="${target}"]`); // FIRST-attempt hit → correct 1, total 2 (A-10)
    await expect(page.locator('#correct-counter')).toHaveText('1');
    await expect(page.locator('#total-counter')).toHaveText('2');
    await page.click('#statistics-toggle');
    await expect(page.locator('#statistics-empty')).toBeHidden();
    const weekGroups = page.locator('#statistics-chart .statistics-week');
    await expect(weekGroups).toHaveCount(1); // weeks without data are not shown (AC2)
    const group = weekGroups.first();
    await expect(group.locator('.statistics-values')).toHaveText('1/2');
    const label = await group.getAttribute('aria-label');
    expect(label).toContain('Kalenderwoche'); // Wochenansicht (Nutzerwunsch 2026-11-01)
    expect(label).toContain('richtig erkannt');
    expect(label).toContain('insgesamt');
    expect(label).not.toContain('..'); // no doubled separator dots (M2 regression)
    await expect(group.locator('.statistics-bar-correct')).toHaveAttribute('aria-hidden', 'true');
  });

  test('the history survives a reload (REQ-069 AC2) while session counters reset (REQ-056)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    await page.click(`[data-note="${target}"]`); // 1/2
    await expect(page.locator('#total-counter')).toHaveText('2');
    await page.reload();
    await expect(page.locator('#correct-counter')).toHaveText('0'); // session counters reset
    await page.click('#statistics-toggle');
    const weekGroups = page.locator('#statistics-chart .statistics-week');
    await expect(weekGroups).toHaveCount(1);
    await expect(weekGroups.first().locator('.statistics-values')).toHaveText('1/2');
  });
});

test.describe('statistics delete (REQ-070, DD-14)', () => {
  test('delete runs only after the inline confirmation; cancel keeps the history (AC1)', async ({
    page,
  }) => {
    await page.goto(APP_URL);
    const target = await startGame(page);
    await page.click(`[data-note="${target}"]`); // 1/2 in the history
    await page.click('#statistics-toggle');
    await page.click('#statistics-clear');
    await expect(page.locator('#statistics-confirm')).toBeVisible();
    await page.click('#statistics-clear-cancel');
    await expect(page.locator('#statistics-confirm')).toBeHidden();
    await expect(page.locator('#statistics-chart .statistics-week')).toHaveCount(1); // nothing deleted
    await page.click('#statistics-clear');
    await page.click('#statistics-clear-confirm');
    await expect(page.locator('#statistics-empty')).toBeVisible(); // empty view (AC3)
    await expect(page.locator('#statistics-chart')).toBeHidden();
    await page.click('#statistics-back');
    await expect(page.locator('#total-counter')).toHaveText('2'); // session counters untouched (AC4)
    await page.reload();
    await page.click('#statistics-toggle');
    await expect(page.locator('#statistics-empty')).toBeVisible(); // stays deleted (AC2)
  });
});

test.describe('PWA smoke (REQ-002)', () => {
  test('manifest is linked and a service worker registers (DEV-SW)', async ({ page }) => {
    await page.goto(APP_URL);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await expect
      .poll(async () =>
        page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length)),
      )
      .toBeGreaterThan(0);
  });
});
