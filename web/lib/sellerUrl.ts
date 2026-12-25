// Where the seller (../seller) answers. It is read when a request comes, so one build runs against any seller.

export function sellerUrl(): string {
  return (process.env.SELLER_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');
}
