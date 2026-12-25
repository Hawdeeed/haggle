// The page reaches the seller through its own origin, so the browser needs no CORS and the seller's address stays on
// the server.

import type { NextConfig } from 'next';
import { sellerUrl } from './lib/sellerUrl.ts';

const nextConfig: NextConfig = {
  turbopack: { root: import.meta.dirname },
  rewrites: async () => [{ source: '/api/mcp', destination: `${sellerUrl()}/mcp` }],
};

export default nextConfig;
