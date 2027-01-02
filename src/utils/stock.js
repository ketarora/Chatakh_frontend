// Stock helpers — one source of truth for "can this be bought right now?".
// A product has ONE stock number (how many pieces are left) and a `sizes`
// list (which sizes that piece comes in). A size is buyable only when the
// product is in stock and that size is in the list. A product with no stock
// field (older records) is treated as available so nothing silently
// disappears from the shop.

export const SITE_SIZES = ["S", "M", "L", "XL"];

const norm = (s) => String(s || "").trim().toUpperCase();

// Every size button the product page shows: the site sizes plus any extra
// size saved on the product.
export const sizesOf = (product) => {
  const saved = Array.isArray(product?.sizes) ? product.sizes.map(norm).filter(Boolean) : [];
  return [...new Set([...SITE_SIZES, ...saved])];
};

// Which sizes this product actually comes in. Empty saved list = all sizes.
export const availableSizesOf = (product) => {
  const saved = Array.isArray(product?.sizes) ? product.sizes.map(norm).filter(Boolean) : [];
  return saved.length ? saved : SITE_SIZES;
};

export const stockOf = (product) => {
  const s = product?.stock;
  if (s === undefined || s === null || s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

// Is this particular size not available?
export const isSizeOutOfStock = (product, size) => {
  const n = stockOf(product);
  if (n !== null && n <= 0) return true;
  const key = norm(size);
  if (!key) return false;
  return !availableSizesOf(product).includes(key);
};

// Whole product gone (stock 0)? With a size: is that size gone?
export const isOutOfStock = (product, size) => {
  const n = stockOf(product);
  if (n !== null && n <= 0) return true;
  if (size) return isSizeOutOfStock(product, size);
  return false;
};

// First size that is available — used as the default pick.
export const firstAvailableSize = (product) => {
  const sizes = sizesOf(product);
  return sizes.find((s) => !isSizeOutOfStock(product, s)) || sizes[0] || "";
};

// Sizes that cannot be bought right now.
export const outSizesOf = (product) =>
  sizesOf(product).filter((s) => isSizeOutOfStock(product, s));

// Product is in stock, but some sizes are not — show the "pick your size"
// hint so the customer knows to check before ordering.
export const hasPartialStock = (product) =>
  !isOutOfStock(product) && outSizesOf(product).length > 0;

// How many pieces one order may take for a size: the lower of stock and the
// site's 10-per-line cap. Unknown stock keeps the cap.
export const maxBuyable = (product, size, cap = 10) => {
  if (size && isSizeOutOfStock(product, size)) return 0;
  const n = stockOf(product);
  if (n === null) return cap;
  return Math.max(0, Math.min(cap, n));
};
