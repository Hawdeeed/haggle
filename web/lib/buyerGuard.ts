// The buyer's limits, enforced in the buyer's browser. The model decides how to bargain, and this decides what may
// leave the page: an offer or a purchase above the limit, or a trade the buyer did not allow, never reaches the shop.
// It holds whatever the model was told or talked into, and with no brief it lets nothing through.

import { toolError } from '@tensorpass/aiconnect';
import type { ApprovalPolicy, ToolCallOptions, ToolDefinition, ToolListOptions, ToolSource } from '@tensorpass/aiconnect';
import type { Brief } from './brief.ts';

export type Limits = Pick<Brief, 'item' | 'seller' | 'limit' | 'trades'>;

type Args = Record<string, unknown>;

// Marks a refusal of this guard among the tool results, so the page can show it as one.
export const HELD_BACK = 'Held back in the buyer\'s browser';

const TOOLS = ['open_haggle', 'make_offer', 'accept_deal'];

function withinLimit(value: unknown, limit: number): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= limit;
}

// Why the call may not leave the page, or null when it may.
export function refusal(name: string, args: Args, limits: Limits | null): string | null {
  if (!limits) {
    return 'the buyer gave no limit';
  }
  switch (name) {
    case 'open_haggle':
      return args.item_id === limits.item.id && args.seller === limits.seller.id
        ? null
        : `the buyer asked for item_id ${limits.item.id} from seller ${limits.seller.id} only`;
    case 'make_offer': {
      if (!withinLimit(args.amount, limits.limit)) {
        return `the offer is not a whole amount within the limit of $${limits.limit}`;
      }
      const trades = args.trades ?? [];
      return Array.isArray(trades) && trades.every((trade) => limits.trades.includes(trade))
        ? null
        : 'the buyer did not allow that trade';
    }
    case 'accept_deal':
      return withinLimit(args.price, limits.limit) ? null : `the price is above the limit of $${limits.limit}`;
    default:
      return 'the buyer\'s agent does not use this tool';
  }
}

export class BuyerGuard implements ToolSource {
  limits: Limits | null = null;
  readonly #shop: ToolSource;

  constructor(shop: ToolSource) {
    this.#shop = shop;
  }

  async listTools(options?: ToolListOptions): Promise<ToolDefinition[]> {
    return (await this.#shop.listTools(options)).filter(({ name }) => TOOLS.includes(name));
  }

  async callTool(name: string, args: Args, options?: ToolCallOptions) {
    const reason = refusal(name, args, this.limits);
    return reason ? toolError(`${HELD_BACK}: ${reason}.`) : this.#shop.callTool(name, args, options);
  }

  // Bargaining runs on its own, and buying always waits for the buyer. A purchase the guard would refuse shows no
  // card, so the buyer is never asked to approve a price above their limit.
  approval(): ApprovalPolicy {
    return {
      mode: 'ask',
      rules: [
        { tool: 'accept_deal', when: (args) => refusal('accept_deal', args, this.limits) !== null, effect: 'deny' },
        { tool: 'accept_deal', effect: 'ask' },
        { tool: 'open_haggle', effect: 'allow' },
        { tool: 'make_offer', effect: 'allow' },
      ],
    };
  }
}
