// Store-wide switch for taking orders. While false the site is browse-only:
// add-to-cart and checkout are disabled and a banner says orders open soon.
// Launch: set NEXT_PUBLIC_ORDERS_OPEN=true in Vercel (Production) and redeploy
// (NEXT_PUBLIC_* is inlined at build time). Pair it with turning Shopify
// payment test mode OFF — see AI/handoffs/wildenflower-launch-plan.md.
export function parseOrdersOpen(value: string | undefined): boolean {
  return value === 'true';
}

export const ORDERS_OPEN = parseOrdersOpen(process.env.NEXT_PUBLIC_ORDERS_OPEN);

export const ORDERS_CLOSED_LABEL = 'Orders open soon';
