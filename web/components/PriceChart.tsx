'use client';

// The haggle as two lines that close in on each other: the seller's asking price and the buyer's offers. The dashed
// line is the buyer's limit, which only this page knows. The ledger under it holds the same numbers as a table.

import { useState } from 'react';
import type { Negotiation } from '../lib/negotiation.ts';
import { priceScale } from '../lib/priceScale.ts';

const FRAME = { width: 640, height: 280, left: 48, right: 104, top: 20, bottom: 32 };
// Two end labels closer than this would overlap.
const LABEL_GAP = 18;

interface PriceChartProps {
  negotiation: Negotiation;
  limit: number;
  columns: number;
}

export function PriceChart({ negotiation, limit, columns }: PriceChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const { rounds, listPrice } = negotiation;
  if (listPrice === null) {
    return null;
  }
  const asking = [listPrice, ...rounds.map((round) => round.asking)];
  const offers = rounds.map((round) => round.offer);
  const { x, y, ticks } = priceScale([...asking, ...offers, limit], columns, FRAME);
  const line = (prices: number[], from: number) => prices
    .map((price, index) => `${index === 0 ? 'M' : 'L'}${x(index + from)} ${y(price)}`).join('');
  const last = rounds.length;
  const askingY = y(asking[last]!);
  const offerY = last > 0 ? y(offers[last - 1]!) : null;
  // The offer's label moves down when the two prices meet.
  const offerLabelY = offerY === null ? 0 : Math.max(offerY, askingY + LABEL_GAP);
  const right = FRAME.width - FRAME.right;
  const label = `Asking price from $${listPrice} to $${asking[last]}`
    + `${last > 0 ? `, offers from $${offers[0]} to $${offers[last - 1]}` : ''}. Your limit is $${limit}.`;

  return (
    <figure className="chart">
      <figcaption>
        <span className="key key-seller">Seller asks</span>
        <span className="key key-buyer">Your AI offers</span>
        <span className="key key-limit">Your limit, ${limit}. The seller never sees it.</span>
      </figcaption>
      <div className="plot">
        <svg viewBox={`0 0 ${FRAME.width} ${FRAME.height}`} role="img" aria-label={label}>
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="grid" x1={FRAME.left} x2={right} y1={y(tick)} y2={y(tick)} />
              <text className="tick" x={FRAME.left - 8} y={y(tick)} dy="0.35em" textAnchor="end">${tick}</text>
            </g>
          ))}
          {Array.from({ length: columns }, (_, step) => (
            <text key={step} className="tick" x={x(step)} y={FRAME.height - 8} textAnchor="middle">
              {step === 0 ? 'Open' : `Offer ${step}`}
            </text>
          ))}
          <line className="limit" x1={FRAME.left} x2={right} y1={y(limit)} y2={y(limit)} />
          {active !== null && (
            <line className="crosshair" x1={x(active)} x2={x(active)} y1={FRAME.top} y2={FRAME.height - FRAME.bottom} />
          )}
          <path className="line seller" d={line(asking, 0)} />
          <path className="line buyer" d={line(offers, 1)} />
          {asking.map((price, step) => <circle key={step} className="dot seller" cx={x(step)} cy={y(price)} r="5" />)}
          {offers.map((price, index) => (
            <circle key={index} className="dot buyer" cx={x(index + 1)} cy={y(price)} r="5" />
          ))}
          <text className="end" x={x(last) + 12} y={askingY} dy="0.35em">${asking[last]}</text>
          {offerY !== null && (
            <text className="end" x={x(last) + 12} y={offerLabelY} dy="0.35em">${offers[last - 1]}</text>
          )}
          {asking.map((_, step) => (
            <rect
              key={step} className="hit" x={x(step) - 40} y={FRAME.top} width="80"
              height={FRAME.height - FRAME.top - FRAME.bottom}
              onPointerEnter={() => setActive(step)} onPointerLeave={() => setActive(null)}
            />
          ))}
        </svg>
        {active !== null && active <= last && (
          <div className="tooltip" style={{ left: `${(x(active) / FRAME.width) * 100}%` }}>
            <strong>{active === 0 ? 'Opening' : `Offer ${active}`}</strong>
            <span>Seller asks ${asking[active]}</span>
            {active > 0 && <span>Your AI offers ${offers[active - 1]}</span>}
          </div>
        )}
      </div>
    </figure>
  );
}
