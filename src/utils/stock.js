// Stock helpers — one source of truth for "can this be bought right now?".
// A product with no stock field (older records) is treated as available so
// nothing silently disappears from the shop.

export const stockOf = (product) => {
  const s = product?.stock;
  if (s === undefined || s === null || s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export const isOutOfStock = (product) => {
  const n = stockOf(product);
  return n !== null && n <= 0;
};

// How many pieces a single order may take: the lower of stock and the site's
// 10-per-line cap. Unknown stock keeps the old cap.
export const maxBuyable = (product, cap = 10) => {
  const n = stockOf(product);
  if (n === null) return cap;
  return Math.max(0, Math.min(cap, n));
};
