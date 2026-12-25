// A line drawing for each item of the catalog, decorative beside the item's name.

import type { ReactNode } from 'react';

const DRAWINGS: Record<string, ReactNode> = {
  'kilim-rug': (
    <>
      <path d="M12 10h40v44H12z" />
      <path d="M12 18h40M12 46h40M32 22l12 10-12 10-12-10zM32 28l5 4-5 4-5-4z" />
      <path d="M16 10V6M24 10V6M32 10V6M40 10V6M48 10V6M16 54v4M24 54v4M32 54v4M40 54v4M48 54v4" />
    </>
  ),
  'film-camera': (
    <>
      <path d="M8 20h48v30H8zM16 20v-6h12v6M40 20v-4h8v4M8 28h12M44 28h12" />
      <circle cx="32" cy="35" r="11" />
      <circle cx="32" cy="35" r="5" />
    </>
  ),
  'record-player': (
    <>
      <path d="M6 12h52v40H6z" />
      <circle cx="27" cy="32" r="15" />
      <circle cx="27" cy="32" r="4" />
      <path d="M50 18v16l-9 9M47 18h6M50 46h.1" />
    </>
  ),
  'brass-lamp': <path d="M16 56h22M27 56V44l-9-14 16-14M30 10l18 10-6 10-18-10zM44 32l4 7" />,
  'chess-set': (
    <>
      <path d="M22 54h24M25 54c0-9 7-10 7-18l-9 3-4-5 9-13 2-8 6 6c9 4 10 20 6 35" />
      <path d="M31 22h.1" />
    </>
  ),
  'leather-satchel': (
    <path d="M8 20h48v34H8zM22 20v-8h20v8M8 20l4 18h40l4-18M20 32v12h6V32M38 32v12h6V32" />
  ),
};

export function ItemMark({ id }: { id: string }) {
  return (
    <svg className="mark" viewBox="0 0 64 64" aria-hidden="true">
      {DRAWINGS[id] ?? <path d="M12 12h40v40H12z" />}
    </svg>
  );
}
