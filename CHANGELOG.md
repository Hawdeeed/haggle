# Changelog

## Unreleased

- Seller: a deterministic bargaining engine with a secret lowest price, three rounds and trades.
- Seller: an MCP server with `open_haggle`, `make_offer` and `accept_deal`.
- Seller: four sellers to bargain with, each with a pace of its own.
- Seller: a rate limit for each visitor, whose address the web app passes on with a shared key.
- Seller: a container image, built and tried in CI, and a deployment guide.
- Web: a guard that keeps offers, purchases and trades within the buyer's limits, in the browser.
- Web: the stall, a live price chart, the purchase card and a receipt with a score.
- Web: bargain by hand, with no AI account, against the same sellers.
- Web: a scoreboard of the visitor and each AI model, kept in the browser.
- Web: share a receipt as a picture made in the browser.
- Tests: whole haggles in a browser, with an honest AI and a rogue one.
