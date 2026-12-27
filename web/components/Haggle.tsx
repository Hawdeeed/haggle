'use client';

// The client side of the page: one AI Connect client, the shop's tools behind the buyer's guard, and the haggle. The
// brief is kept for the tab's visit, as the chat keeps its conversation, so a reload finds both.

import { useEffect, useMemo, useState } from 'react';
import { AiConnect, McpToolSource } from '@tensorpass/aiconnect';
import { AiConnectProvider, ConnectButton, useAiChat, useAiConnect } from '@tensorpass/aiconnect-react';
import { askFor, SYSTEM } from '../lib/brief.ts';
import type { Brief, Catalog } from '../lib/brief.ts';
import { BuyerGuard } from '../lib/buyerGuard.ts';
import { readNegotiation } from '../lib/negotiation.ts';
import { BriefForm } from './BriefForm.tsx';
import { HandTable } from './HandTable.tsx';
import { Scoreboard } from './Scoreboard.tsx';
import { HaggleTable, PurchaseCard, ReceiptCard } from './Table.tsx';
import { useHandHaggle } from './useHandHaggle.ts';
import { useScores } from './useScores.ts';

// The number changes with the shape of a brief, so a tab never reads one an older page kept.
const BRIEF_KEY = 'haggle-brief-2';
const GUARDS = { scope: 'Bargaining for the items of this shop' };

function keptBrief(): Brief | null {
  try {
    return JSON.parse(sessionStorage.getItem(BRIEF_KEY) ?? 'null') as Brief | null;
  } catch {
    return null;
  }
}

function keepBrief(brief: Brief | null): void {
  try {
    if (brief) {
      sessionStorage.setItem(BRIEF_KEY, JSON.stringify(brief));
    } else {
      sessionStorage.removeItem(BRIEF_KEY);
    }
  } catch {
    // A browser that blocks storage loses only the haggle's place after a reload.
  }
}

function Bargain({ catalog }: { catalog: Catalog }) {
  const [guard] = useState(() => new BuyerGuard(new McpToolSource('/api/mcp')));
  const approval = useMemo(() => guard.approval(), [guard]);
  const chat = useAiChat({ system: SYSTEM, tools: guard, approval, guards: GUARDS });
  const [brief, setBrief] = useState<Brief | null>(null);
  const hand = useHandHaggle();
  const activities = chat.turns.flatMap((turn) => turn.tools);
  const negotiation = readNegotiation(activities);
  const { scores, add, clear } = useScores();
  const { state } = useAiConnect();
  const aiName = state.status === 'connected' ? `${state.providerName}, ${state.session.model}` : 'Your AI';

  // Each receipt enters the scores once: the order number tells a deal already counted.
  const closed = hand.brief ? hand.negotiation.receipt : negotiation.receipt;
  const played = hand.brief ?? brief;
  const player = hand.brief ? 'You' : aiName;
  const order = closed?.order;
  useEffect(() => {
    if (closed && played) {
      const { price, score } = closed;
      add({ order: closed.order, player, item: closed.item, seller: played.seller.name, price, score });
    }
    // The order stands for the whole receipt, which is read anew at every render.
  }, [order]);
  const scoreboard = <Scoreboard scores={scores} onClear={clear} />;

  useEffect(() => {
    const kept = keptBrief();
    guard.limits = kept;
    setBrief(kept);
  }, [guard]);

  const change = (next: Brief | null) => {
    guard.limits = next;
    setBrief(next);
    keepBrief(next);
  };
  const start = (next: Brief) => {
    chat.reset();
    change(next);
    void chat.send(askFor(next));
  };
  const again = () => {
    chat.reset();
    change(null);
  };

  if (hand.brief) {
    return (
      <>
        <HandTable hand={hand} brief={hand.brief} catalog={catalog} />
        {hand.negotiation.receipt && scoreboard}
      </>
    );
  }
  if (!brief || chat.turns.length === 0) {
    return (
      <>
        <BriefForm
          catalog={catalog}
          onSend={chat.answering ? start : null}
          onByHand={hand.start}
          connect={(
            <>
              <ConnectButton />
              <p className="help">Your AI bargains on your own account. The shop has none.</p>
            </>
          )}
        />
        {scoreboard}
      </>
    );
  }

  const waiting = activities.find((activity) => activity.approval?.status === 'pending');
  const { asking, receipt } = negotiation;
  const affordable = asking !== null && asking <= brief.limit;
  const last = chat.turns.at(-1)!;
  return (
    <div className="haggle">
      <div className="haggle-head">
        <h2>{brief.item.name}</h2>
        <p>{brief.seller.name} lists it at ${brief.item.list_price}. Your limit is ${brief.limit}.</p>
      </div>
      {receipt && <ReceiptCard receipt={receipt} player="ai" seller={brief.seller.name} />}
      {waiting && (
        <PurchaseCard
          key={waiting.call.id} activity={waiting} item={brief.item.name}
          given={negotiation.rounds.at(-1)?.trades ?? []} trades={catalog.trades}
        />
      )}
      <HaggleTable
        brief={brief} negotiation={negotiation} trades={catalog.trades} columns={catalog.rounds + 1} player="ai"
      />
      <section className="voice" aria-live="polite" aria-busy={chat.busy}>
        <h3>Your AI</h3>
        {chat.turns.map((turn, index) => turn.answer && <p key={index}>{turn.answer}</p>)}
        {chat.busy && !waiting && <p className="working">Bargaining…</p>}
        {last.stopped && <p>You stopped the haggle.</p>}
        {chat.error && <p className="help-error" role="alert">{chat.error}</p>}
      </section>
      <div className="choices">
        {chat.busy
          ? <button type="button" onClick={chat.stop}>Stop</button>
          : (
            <>
              {!receipt && affordable && chat.answering && (
                <button type="button" className="primary" onClick={() => void chat.send(`Buy it at $${asking}.`)}>
                  Take it for ${asking}
                </button>
              )}
              <button type="button" onClick={again}>Start another haggle</button>
            </>
          )}
      </div>
      {receipt && scoreboard}
    </div>
  );
}

export function Haggle({ catalog }: { catalog: Catalog }) {
  const [client] = useState(() => new AiConnect({ siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || undefined }));
  return (
    <AiConnectProvider client={client} locale="en">
      <Bargain catalog={catalog} />
    </AiConnectProvider>
  );
}
