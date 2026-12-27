// A haggle the buyer plays by hand. It goes through the same guard, tools and seller as one an AI plays, so the two
// scores compare.

import { useRef, useState } from 'react';
import { McpToolSource } from '@tensorpass/aiconnect';
import type { Brief } from '../lib/brief.ts';
import { BuyerGuard } from '../lib/buyerGuard.ts';
import { failed, readNegotiation } from '../lib/negotiation.ts';
import type { Activity } from '../lib/negotiation.ts';

export function useHandHaggle() {
  const [guard] = useState(() => new BuyerGuard(new McpToolSource('/api/mcp')));
  const [brief, setBrief] = useState<Brief | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [busy, setBusy] = useState(false);
  // Counts the haggles, so an answer to one the buyer left is dropped.
  const current = useRef(0);
  const negotiation = readNegotiation(activities);

  const call = async (name: string, args: Record<string, unknown>) => {
    const haggle = current.current;
    setBusy(true);
    let result: string | null = null;
    try {
      const answer = await guard.callTool(name, args);
      result = typeof answer === 'string' ? answer : null;
    } catch (error) {
      console.error('The seller did not answer', error);
    }
    if (haggle === current.current) {
      setActivities((before) => [...before, { call: { id: `hand-${before.length}`, name, arguments: args }, result }]);
      setBusy(false);
    }
  };
  const open = (next: Brief | null) => {
    current.current += 1;
    guard.limits = next;
    setBrief(next);
    setActivities([]);
    setBusy(false);
  };

  return {
    brief,
    negotiation,
    busy,
    // Whether the last move got no usable answer.
    failed: !busy && activities.length > 0 && failed(activities.at(-1)!),
    start: (next: Brief) => {
      open(next);
      void call('open_haggle', { item_id: next.item.id, seller: next.seller.id });
    },
    offer: (amount: number, trades: string[]) => (
      call('make_offer', { haggle_id: negotiation.haggleId, amount, trades })
    ),
    buy: (price: number) => call('accept_deal', { haggle_id: negotiation.haggleId, price }),
    leave: () => open(null),
  };
}

export type HandHaggle = ReturnType<typeof useHandHaggle>;
