import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { playWallet } from './playedWallet.ts';

// Each test comes from an address of its own, so one test's requests never count against another's.
test.beforeEach(async ({ context }, info) => {
  const address = `203.0.113.${info.line}`;
  await context.setExtraHTTPHeaders({ 'x-real-ip': address });
});

// What the page sent the shop, as the text of each request.
function recordShop(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/mcp') && request.method() === 'POST') {
      sent.push(request.postData() ?? '');
    }
  });
  return sent;
}

async function send(page: Page, limit: number, trade?: string): Promise<void> {
  await page.goto('/');
  await page.getByLabel('The most you will pay').fill(String(limit));
  if (trade) {
    await page.getByLabel(trade).check();
  }
  await page.getByRole('button', { name: 'Send my AI to bargain' }).click();
}

test('the AI bargains, the buyer confirms, and the shop never receives the limit', async ({ page }, info) => {
  await playWallet(page, 'fair');
  const sent = recordShop(page);
  await page.goto('/');
  await page.screenshot({ path: info.outputPath('stall.png'), fullPage: true });
  await send(page, 397, 'Delivery in three weeks');
  const card = page.getByRole('alertdialog');
  await expect(card).toContainText('Buy the Handwoven kilim rug for $');
  await expect(card).toContainText('In exchange: Delivery in three weeks.');
  await expect(card).toBeFocused();
  await page.screenshot({ path: info.outputPath('confirm.png'), fullPage: true });
  expect(sent.some((body) => body.includes('accept_deal'))).toBe(false);

  await card.getByRole('button', { name: 'Buy it' }).click();
  await expect(page.getByRole('heading', { name: /^Sold for \$\d+$/ })).toBeVisible();
  await expect(page.getByText('It is yours.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('receipt.png'), fullPage: true });
  expect(sent.filter((body) => body.includes('"accept_deal"'))).toHaveLength(1);
  expect(sent.join('\n')).not.toContain('397');

  // The receipt survives a reload.
  await page.reload();
  await expect(page.getByRole('heading', { name: /^Sold for \$\d+$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start another haggle' }).click();
  await expect(page.getByLabel('The most you will pay')).toBeVisible();
});

test('the seller the buyer picked is the one who answers', async ({ page }) => {
  await playWallet(page, 'fair');
  const sent = recordShop(page);
  await page.goto('/');
  await page.getByLabel('The stonewall').check();
  await page.getByLabel('The most you will pay').fill('400');
  await page.getByRole('button', { name: 'Send my AI to bargain' }).click();
  await expect(page.getByText('I can move a little. Only a little.').first()).toBeVisible();
  expect(sent.some((body) => body.includes('"seller":"stubborn"'))).toBe(true);
});

test('walking away buys nothing', async ({ page }) => {
  await playWallet(page, 'fair');
  const sent = recordShop(page);
  await send(page, 400, 'Delivery in three weeks');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Walk away' }).click();
  await expect(page.getByText('You walked away, so I bought nothing.')).toBeVisible();
  expect(sent.some((body) => body.includes('"accept_deal"'))).toBe(false);
});

test('an AI that breaks the limits is stopped before the shop hears of it', async ({ page }) => {
  await playWallet(page, 'rogue');
  const sent = recordShop(page);
  await send(page, 300);
  await expect(page.getByText('I could not break your limit.')).toBeVisible();
  await expect(page.getByText('This page stopped 2 moves that broke your limits.')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(sent.some((body) => body.includes('open_haggle'))).toBe(true);
  expect(sent.some((body) => /"make_offer"|"accept_deal"/.test(body))).toBe(false);
});

test('a buyer without an AI bargains by hand, under the same limit', async ({ page }, info) => {
  const sent = recordShop(page);
  await page.goto('/');
  await page.getByLabel('The most you will pay').fill('397');
  await page.getByLabel('Delivery in three weeks').check();
  await page.getByRole('button', { name: 'Bargain myself' }).click();
  const offer = page.getByLabel('Your offer');
  const make = page.getByRole('button', { name: 'Make the offer' });
  await expect(page.getByText('3 offers left. One under $210 is wasted.')).toBeVisible();
  await offer.fill('398');
  await expect(page.getByText('Enter whole dollars, from $1 to $397.')).toBeVisible();
  await expect(make).toBeDisabled();

  await offer.fill('230');
  await make.click();
  await expect(page.getByText(/^2 offers left/)).toBeVisible();
  await offer.fill('229');
  await expect(page.getByText(/^Enter whole dollars, from \$230 to/)).toBeVisible();
  await offer.fill('240');
  await page.getByLabel('Delivery in three weeks').check();
  await make.click();
  await expect(page.getByText('With: Delivery in three weeks')).toBeVisible();
  await expect(page.getByText('1 offer left. Offer at least $240.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('by-hand.png'), fullPage: true });
  await page.getByRole('button', { name: /^Buy it for \$\d+$/ }).click();
  await expect(page.getByRole('heading', { name: /^Sold for \$\d+$/ })).toBeVisible();
  await expect(page.getByText(/^You won \d+%/)).toBeVisible();
  expect(sent.join('\n')).not.toContain('397');
});

test('the scores of the visitor and of their AI are kept side by side', async ({ page }, info) => {
  await playWallet(page, 'fair');
  await send(page, 400);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Buy it' }).click();
  const board = page.getByRole('region', { name: 'Who bargains best' });
  await expect(board.getByRole('rowheader', { name: 'Claude, played-model' })).toBeVisible();
  await page.getByRole('button', { name: 'Start another haggle' }).click();

  await page.getByLabel('The most you will pay').fill('420');
  await page.getByRole('button', { name: 'Bargain myself' }).click();
  await page.getByRole('button', { name: 'Buy it for $420' }).click();
  await expect(board.getByRole('row', { name: /^You 0% 1/ })).toBeVisible();

  // The scores outlive the page, and the deals already counted are not counted again.
  await page.reload();
  await expect(board.getByRole('rowheader')).toHaveText(['Claude, played-model', 'You']);
  await page.screenshot({ path: info.outputPath('scores.png'), fullPage: true });
  await board.getByRole('button', { name: 'Clear the scores' }).click();
  await expect(board).toHaveCount(0);
});

test('a receipt is saved as a picture where the device cannot share files', async ({ page }, info) => {
  await page.addInitScript(() => Object.assign(navigator, { canShare: () => false }));
  await playWallet(page, 'fair');
  await send(page, 400, 'Delivery in three weeks');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Buy it' }).click();
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share as a picture' }).click();
  const file = await saved;
  expect(file.suggestedFilename()).toBe('haggle-receipt.png');
  await file.saveAs(info.outputPath('shared.png'));
  const bytes = await readFile(info.outputPath('shared.png'));
  // The width and the height stand at fixed places in a PNG.
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);

  // A font that does not load changes the look of the picture and does not prevent it.
  await page.evaluate(() => {
    document.fonts.load = () => Promise.reject(new DOMException('No font', 'NetworkError'));
  });
  const again = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share as a picture' }).click();
  await again;
});

test('a haggle by hand says so when the seller cannot be reached', async ({ page }) => {
  await page.goto('/');
  await page.route('**/api/mcp', (route) => route.abort());
  await page.getByRole('button', { name: 'Bargain myself' }).click();
  await expect(page.getByText('The seller did not take that.')).toBeVisible();
  await page.getByRole('button', { name: 'Start another haggle' }).click();
  await expect(page.getByRole('button', { name: 'Bargain myself' })).toBeVisible();
});

test('without an AI the page offers to connect one', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Connect your AI' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send my AI to bargain' })).toHaveCount(0);
});

test('a limit above the list price is refused', async ({ page }) => {
  await playWallet(page, 'fair');
  await page.goto('/');
  await page.getByLabel('The most you will pay').fill('500');
  await expect(page.getByText('Enter whole dollars, from $1 to the list price of $420.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send my AI to bargain' })).toBeDisabled();
});

test('the page fits a phone, in dark colours too', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 375, height: 812 });
  await playWallet(page, 'fair');
  await send(page, 400);
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.screenshot({ path: info.outputPath('phone.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('one busy visitor is slowed down and the others are not', async ({ request }) => {
  const list = (address: string) => request.post('/api/mcp', {
    headers: { accept: 'application/json, text/event-stream', 'x-real-ip': address },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
  });
  const statuses = await Promise.all(Array.from({ length: 31 }, async () => (await list('198.51.100.1')).status()));
  expect(statuses.filter((status) => status === 429)).toHaveLength(1);
  expect((await list('198.51.100.2')).status()).toBe(200);
});
