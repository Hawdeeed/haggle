// Where the seller (../seller) answers.

export function sellerUrl(): string {
  return (process.env.SELLER_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');
}
