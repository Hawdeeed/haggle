// Lists the shop's catalog on the server and hands it to the haggle, which runs in the browser.

import { Haggle } from '../components/Haggle.tsx';
import type { Catalog } from '../lib/brief.ts';
import { sellerUrl } from '../lib/sellerUrl.ts';

export const dynamic = 'force-dynamic';

async function readCatalog(): Promise<Catalog | null> {
  try {
    const response = await fetch(`${sellerUrl()}/catalog`, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    return response.ok ? await response.json() as Catalog : null;
  } catch (error) {
    console.error('The seller did not answer', error);
    return null;
  }
}

export default async function Home() {
  const catalog = await readCatalog();
  return (
    <main>
      <header className="masthead">
        <p className="wordmark">Haggle</p>
        <h1>Your AI bargains. You keep the change.</h1>
        <p className="lede">
          Shop assistants work for the shop. This one runs on your own AI account, so it works for you.
          Pick something, set your limit, and send it to the seller.
        </p>
      </header>
      {catalog
        ? <Haggle catalog={catalog} />
        : <p className="notice" role="alert">The seller is not at the stall right now. Reload the page in a moment.</p>}
    </main>
  );
}
