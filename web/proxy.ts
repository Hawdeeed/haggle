// The page reaches the seller at /api/mcp on its own origin, so the browser needs no CORS and never learns the
// seller's address. The request carries the visitor's address, for the seller's rate limit, with the key that makes the
// seller believe it. Both headers are set here on every request, so a visitor cannot supply their own.

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { sellerUrl } from './lib/sellerUrl.ts';

export function proxy(request: NextRequest): NextResponse {
  const headers = new Headers(request.headers);
  headers.set('x-haggle-visitor', request.headers.get(process.env.VISITOR_ADDRESS_HEADER || 'x-real-ip') ?? '');
  headers.set('x-haggle-key', process.env.HAGGLE_PROXY_KEY ?? '');
  // The shop has no use for the visitor's cookies.
  headers.delete('cookie');
  return NextResponse.rewrite(`${sellerUrl()}/mcp`, { request: { headers } });
}

export const config = { matcher: '/api/mcp' };
