// The geometry of the price chart: one dollar axis, and one column for the opening and for each round.

export interface Scale {
  x: (step: number) => number;
  y: (price: number) => number;
  ticks: number[];
}

export interface Frame {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const STEPS = [5, 10, 20, 25, 50, 100, 200, 500];

export function priceScale(prices: number[], columns: number, frame: Frame): Scale {
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const size = STEPS.find((step) => (high - low) / step <= 4) ?? 1000;
  const bottom = Math.floor(low / size) * size;
  const top = Math.max(Math.ceil(high / size) * size, bottom + size);
  const plotHeight = frame.height - frame.top - frame.bottom;
  const plotWidth = frame.width - frame.left - frame.right;
  const ticks = Array.from({ length: Math.round((top - bottom) / size) + 1 }, (_, index) => bottom + index * size);
  return {
    x: (step) => frame.left + (columns > 1 ? (step / (columns - 1)) * plotWidth : 0),
    y: (price) => frame.top + ((top - price) / (top - bottom)) * plotHeight,
    ticks,
  };
}
