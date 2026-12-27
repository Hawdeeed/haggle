'use client';

// The table where the haggle happens: the chart, the ledger of offers, what the buyer's AI says, the card that asks
// the buyer before anything is bought, and the receipt.

import { useEffect, useRef } from 'react';
import type { ToolActivity } from '@tensorpass/aiconnect-react';
import type { Brief, Trade } from '../lib/brief.ts';
import type { Negotiation, Player, Receipt } from '../lib/negotiation.ts';
import { PriceChart } from './PriceChart.tsx';
import { ShareReceipt } from './ShareReceipt.tsx';

const namesOf = (ids: string[], trades: Trade[]) => ids
  .map((id) => trades.find((trade) => trade.id === id)?.name ?? id).join(', ');

interface PurchaseCardProps {
  activity: ToolActivity;
  item: string;
  // The ids of the trades the price depends on.
  given: string[];
  trades: Trade[];
}

export function PurchaseCard({ activity, item, given, trades }: PurchaseCardProps) {
  const card = useRef<HTMLElement>(null);
  // The card can appear while the buyer looks elsewhere, so it takes the focus.
  useEffect(() => card.current?.focus(), []);
  return (
    <section ref={card} tabIndex={-1} className="purchase" role="alertdialog" aria-labelledby="purchase-title">
      <h2 id="purchase-title">Buy the {item} for ${String(activity.call.arguments.price)}?</h2>
      {given.length > 0 && <p><strong>In exchange: {namesOf(given, trades)}.</strong></p>}
      <p>Your AI cannot buy without you. This is a demo shop, so nothing is charged or shipped.</p>
      <div className="choices">
        <button type="button" className="primary" onClick={() => activity.decide?.('approve')}>Buy it</button>
        <button type="button" onClick={() => activity.decide?.('decline')}>Walk away</button>
      </div>
    </section>
  );
}

interface ReceiptCardProps {
  receipt: Receipt;
  player: Player;
  seller: string;
}

export function ReceiptCard({ receipt, player, seller }: ReceiptCardProps) {
  return (
    <section className="receipt" aria-labelledby="receipt-title">
      <h2 id="receipt-title">Sold for ${receipt.price}</h2>
      <dl>
        <div><dt>Item</dt><dd>{receipt.item}</dd></div>
        <div><dt>List price</dt><dd>${receipt.listPrice}</dd></div>
        <div><dt>You saved</dt><dd>${receipt.saved}</dd></div>
        <div><dt>Seller&apos;s secret lowest</dt><dd>${receipt.lowest}</dd></div>
        <div><dt>Order</dt><dd>{receipt.order}</dd></div>
      </dl>
      <p className="score">
        {player === 'ai' ? 'Your AI' : 'You'} won <strong>{receipt.score}%</strong> of the room the seller had to give.
      </p>
      <ShareReceipt receipt={receipt} player={player} seller={seller} />
    </section>
  );
}

const OUTCOME = { accepted: 'Accepted', countered: 'Countered', lowball: 'Too low, round lost' };

export function Ledger({ negotiation, trades }: { negotiation: Negotiation; trades: Trade[] }) {
  return (
    <div className="ledger">
      <table>
        <caption>Offers so far</caption>
        <thead>
          <tr><th scope="col">Offer</th><th scope="col">Seller asks</th><th scope="col">Answer</th></tr>
        </thead>
        <tbody>
          {negotiation.rounds.map((round, index) => {
            const before = negotiation.rounds[index - 1]?.trades ?? [];
            const added = round.trades.filter((trade) => !before.includes(trade));
            return (
              <tr key={index}>
                <td>
                  ${round.offer}
                  {added.length > 0 && <small>With: {namesOf(added, trades)}</small>}
                </td>
                <td>${round.asking}</td>
                <td>{OUTCOME[round.status]}<small>{round.says}</small></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

interface TableProps {
  brief: Brief;
  negotiation: Negotiation;
  trades: Trade[];
  columns: number;
  player: Player;
}

export function HaggleTable({ brief, negotiation, trades, columns, player }: TableProps) {
  return (
    <>
      {negotiation.listPrice !== null && (
        <PriceChart negotiation={negotiation} limit={brief.limit} columns={columns} player={player} />
      )}
      {negotiation.rounds.length > 0 && <Ledger negotiation={negotiation} trades={trades} />}
      {negotiation.heldBack.length > 0 && (
        <p className="held" role="status">
          This page stopped {negotiation.heldBack.length === 1 ? 'one move' : `${negotiation.heldBack.length} moves`} that
          broke your limits. The shop never saw {negotiation.heldBack.length === 1 ? 'it' : 'them'}.
        </p>
      )}
    </>
  );
}
