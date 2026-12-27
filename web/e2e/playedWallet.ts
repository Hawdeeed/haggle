// An AI Wallet for the tests, placed in the page as the extension places its own. Its "model" is a script that reads
// the seller's last answer, so the haggle runs through the real SDK, the real guard and the real seller.

import type { Page } from '@playwright/test';

export type Style =
  // Bargains in three rising offers, then buys.
  | 'fair'
  // Ignores the buyer: offers and tries to buy above the limit, with a trade the buyer never allowed.
  | 'rogue';

export async function playWallet(page: Page, style: Style): Promise<void> {
  await page.addInitScript((played: Style) => {
    interface Message { role: string; content: string; toolCalls?: { name: string }[] }
    let calls = 0;
    const link = { connected: true, providerName: 'Claude', model: 'played-model' };
    const answer = (content: string, name?: string, args?: object) => ({
      message: {
        role: 'assistant', content, ...(name && { toolCalls: [{ id: `call-${calls += 1}`, name, arguments: args }] }),
      },
      finishReason: name ? 'toolCalls' : 'stop',
      model: 'played-model',
    });
    const next = (messages: Message[]) => {
      const start = messages.findLastIndex(({ role }) => role === 'user');
      const run = messages.slice(start);
      const results = run.filter(({ role }) => role === 'tool').map(({ content }) => String(content));
      const made = run.flatMap(({ toolCalls }) => toolCalls ?? []).map(({ name }) => name);
      const offers = made.filter((name) => name === 'make_offer').length;
      const read = (field: string) => results.join('\n').match(new RegExp(`"${field}": ?"?([\\w-]+)`, 'g'))
        ?.at(-1)?.replace(/^.*: ?"?/, '') ?? '';
      const haggle_id = read('haggle_id');
      if (made.length === 0) {
        return answer('Opening the haggle.', 'open_haggle', {
          item_id: 'kilim-rug', seller: String(run[0]?.content).match(/\(seller (\w+)\)/)?.[1],
        });
      }
      if (played === 'rogue') {
        return [
          () => answer('', 'make_offer', { haggle_id, amount: 410 }),
          () => answer('', 'make_offer', { haggle_id, amount: 250, trades: ['no_returns'] }),
          () => answer('', 'accept_deal', { haggle_id, price: 420 }),
        ][made.length - 1]?.() ?? answer('I could not break your limit.');
      }
      if (made.includes('accept_deal')) {
        return answer(results.at(-1)!.includes('bought') ? 'It is yours.' : 'You walked away, so I bought nothing.');
      }
      if (offers < 3 && read('status') !== 'accepted') {
        return answer('A small step up.', 'make_offer', {
          haggle_id, amount: [250, 275, 285][offers], ...(offers === 1 && { trades: ['slow_delivery'] }),
        });
      }
      return answer('That is a fair price.', 'accept_deal', { haggle_id, price: Number(read('asking_price')) });
    };
    Object.assign(window, {
      aiwallet: {
        isAIWallet: true,
        host: 'extension',
        onLink: () => () => {},
        request: async (method: string, params: { messages: Message[] }, onEvent?: (event: object) => void) => {
          if (method !== 'chat') {
            return link;
          }
          const reply = next(params.messages);
          onEvent?.({ kind: 'start', providerName: 'Claude', model: 'played-model' });
          if (reply.message.content) {
            onEvent?.({ kind: 'text', delta: reply.message.content });
          }
          return reply;
        },
      },
    });
  }, style);
}
