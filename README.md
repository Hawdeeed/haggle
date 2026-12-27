# Haggle

**A shop with no fixed prices, where your own AI does the bargaining.**

A shop's chatbot works for the shop, because the shop pays for it. [AI Connect](https://github.com/tensorpass/aiconnect)
runs a site's AI on the visitor's own ChatGPT, Claude or Gemini account. If the visitor pays for the model, the model
can take the visitor's side. Haggle is a small shop built on that idea.

![A haggle over a rug: the seller's price falls from $420 to $285 while the AI's offers rise to meet it](docs/haggle.png)

The screenshot comes from the browser tests, where a script plays the AI.

## How it works

1. You pick an item and a seller, set the most you will pay, and choose what you would give up, such as fast delivery.
2. Your AI opens a haggle and makes up to three offers. The seller counters, accepts, or refuses to move.
3. The page asks you before anything is bought.
4. The receipt reveals the seller's secret lowest price, and how much of the possible discount your AI won. You
   can share it as a picture.

You can also bargain by hand, with no AI account, and see whether your AI does better. The page keeps the
score of each deal in your browser and ranks you beside every AI model you tried.

It is a demo: nothing is charged or shipped.

```mermaid
sequenceDiagram
    participant You
    participant Page as Page, with the buyer's guard
    participant AI as Your AI account
    participant Seller as Seller (Python MCP server)
    You->>Page: item, limit, allowed trades
    Page->>AI: bargain for me
    AI->>Page: make_offer $250
    Page->>Page: within the limit?
    Page->>Seller: make_offer $250
    Seller-->>AI: countered, asking $370
    AI->>Page: accept_deal $285
    Page->>You: buy it for $285?
    You->>Page: yes
    Page->>Seller: accept_deal $285
```

## What keeps it fair

| Risk | What stops it | Where |
| --- | --- | --- |
| The AI offers more than you allowed | The page checks each call before it leaves the browser | [`buyerGuard.ts`](web/lib/buyerGuard.ts) |
| The AI buys without asking | AI Connect's approval gate holds every purchase for your click | [`buyerGuard.ts`](web/lib/buyerGuard.ts) |
| The AI tells the shop your limit | The tools take numbers and fixed choices, so there is no text field to say it in | [`server.py`](seller/src/haggle_seller/server.py) |
| Someone talks the seller below cost | Arithmetic sets the price. No model runs on the seller's side | [`engine.py`](seller/src/haggle_seller/engine.py) |
| The AI misreports the result | The chart, ledger and receipt read the seller's answers, not the AI's words | [`negotiation.ts`](web/lib/negotiation.ts) |

## Run it

You need Node.js 26, Python 3.12 or later, and [uv](https://docs.astral.sh/uv/).

```bash
cd seller
uv sync
uv run python -m haggle_seller      # http://127.0.0.1:8000
```

In a second terminal:

```bash
cd web
npm ci
npm run dev                         # http://localhost:3000
```

Connect an AI account through [AI Wallet](https://tensorpass.app/wallet) to send your AI, or choose
**Bargain myself** to play without one. Copy `web/.env.example` to
`web/.env.local` to add a TensorPass site key.

| Variable | Used by | Default |
| --- | --- | --- |
| `SELLER_URL` | web | `http://127.0.0.1:8000` |
| `HAGGLE_PROXY_KEY` | web and seller: the secret they share, so the seller can tell visitors apart | none |
| `VISITOR_ADDRESS_HEADER` | web: the header your host sets to the visitor's address | `x-real-ip` |
| `NEXT_PUBLIC_TENSORPASS_SITE_KEY` | web, at build time | none |
| `HOST`, `PORT` | seller | `127.0.0.1`, `8000` |
| `HAGGLE_RATE_LIMIT` | seller: calls a visitor may make in a minute | `90` |
| `HAGGLE_HOSTS` | seller: the `Host` values it answers | `127.0.0.1:8000,localhost:8000` |
| `HAGGLE_ORIGINS` | seller: the page origins it answers | `http://localhost:3000,http://127.0.0.1:3000` |

To put it on a public address, follow [the deployment guide](docs/deploy.md).

## Test it

```bash
cd seller && uv run pytest && uv run ruff check .
cd web && npm run typecheck && npm test && npm run build && npm run e2e
```

One engine test plays 20,000 random haggles and checks that none ends below the seller's lowest price. The browser
tests use the real SDK, guard and seller with a scripted wallet. One of its scripts is a rogue AI that ignores the
buyer's limit, and the test checks that the shop never hears its offers.

## Limits

- The shop serves the page, so the guard protects you from a mistaken or manipulated AI, not from a dishonest shop. For
  that, the guard would have to live in the wallet.
- Your AI provider sees your limit, since your AI needs it to bargain.
- Open haggles live in the memory of one seller process, for 30 minutes.
- A buyer can open haggle after haggle and hope for a softer seller. The price still never falls below the floor range.
- Without `HAGGLE_PROXY_KEY`, every visitor of the web app shares one rate limit.

## Why three offers

AI Connect's chat hook gives a question six model steps. One haggle uses all six: open, three offers, buy, and a closing
sentence.

## Licence

[MIT](LICENSE)
