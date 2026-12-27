# Deploy Haggle

Haggle has two parts. The web app is a Next.js server, and the seller is a container. Visitors reach only the web app,
which passes their calls on to the seller.

## 1. The seller

Run [`seller/Dockerfile`](../seller/Dockerfile) on any host that runs a container. Give it **one instance**: open
haggles live in the memory of one process, so a second instance would not know them. A host that stops an idle
container drops the haggles in progress.

| Variable | Value |
| --- | --- |
| `HAGGLE_HOSTS` | the seller's own domain, such as `seller.example.com` |
| `HAGGLE_ORIGINS` | the web app's origin, such as `https://haggle.example.com` |
| `HAGGLE_PROXY_KEY` | a long random secret, such as the output of `openssl rand -hex 32` |
| `PORT` | only if the host does not set it. The default is `8000` |

`https://<the seller's domain>/healthz` answers when the seller is up. Use it as the host's health check.

## 2. The site key

```bash
npx @tensorpass/aiconnect site-key <the web app's domain>
```

The key is public. It ends up in the page, so set it before the build.

## 3. The web app

Deploy the `web` folder to any host that runs Next.js, with these variables:

| Variable | Value |
| --- | --- |
| `SELLER_URL` | the seller's address, such as `https://seller.example.com` |
| `HAGGLE_PROXY_KEY` | the same secret as the seller's |
| `VISITOR_ADDRESS_HEADER` | the header in which the host puts the visitor's address. It must overwrite what a visitor sends, or a visitor could dodge the rate limit |
| `NEXT_PUBLIC_TENSORPASS_SITE_KEY` | the site key |

## 4. Check it

1. Open the page. The items appear, so the web app reaches the seller.
2. Choose **Bargain myself** and make an offer. The seller answers, so `HAGGLE_HOSTS` and `HAGGLE_ORIGINS` are right.
3. Connect an AI and send it to bargain.
