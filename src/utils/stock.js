// Stock helpers — one source of truth for "can this be bought right now?".
// Products with a per-size `sizeStock` map use that. Older products only have
// a single `stock` number: it applies to every size until admin sets per-size
// stock. A product with no stock field at all is treated as available so
// nothing silently disappears from the shop.

export const DEFAULT_SIZES = ["S", "M", "L", "XL"];

export const sizeStockOf = (product) => {
  const m = product?.sizeStock;
  if (!m || typeof m !== "object" || Array.isArray(m)) return null;
  const entries = Object.entries(m).filter(([, v]) => v !== null && v !== "" && Number.isFinite(Number(v)));
  if (!entries.length) return null;
  return Object.fromEntries(entries.map(([k, v]) => [String(k).toUpperCase(), Math.max(0, Math.floor(Number(v)))]));
};

export const sizesOf = (product) => {
  const list = Array.isArray(product?.sizes) ? product.sizes.filter(Boolean) : [];
  return list.length ? list : DEFAULT_SIZES;
};

export const stockOf = (product) => {
  const s = product?.stock;
  if (s === undefined || s === null || s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

// How many pieces are left for one size. `null` = unknown (no cap info).
export const stockForSize = (product, size) => {
  const map = sizeStockOf(product);
  if (map) {
    const key = String(size || "").toUpperCase();
    if (!key) return null;
    return map[key] ?? 0;
  }
  return stockOf(product);
};

export const isSizeOutOfStock = (product, size) => {
  const n = stockForSize(product, size);
  return n !== null && n <= 0;
};

// With no size: is the whole product gone (every size at 0)?
// With a size: is that size gone?
export const isOutOfStock = (product, size) => {
  const map = sizeStockOf(product);
  if (map) {
    if (size) return (map[String(size).toUpperCase()] ?? 0) <= 0;
    const total = sizesOf(product).reduce((sum, s) => sum + (map[String(s).toUpperCase()] ?? 0), 0);
    return total <= 0;
  }
  const n = stockOf(product);
  return n !== null && n <= 0;
};

// First size that is in stock — used as the default pick.
export const firstAvailableSize = (product) => {
  const sizes = sizesOf(product);
  return sizes.find((s) => !isSizeOutOfStock(product, s)) || sizes[0] || "";
};

// How many pieces a single order may take for one size: the lower of that
// size's stock and the site's 10-per-line cap. Unknown stock keeps the cap.
export const maxBuyable = (product, size, cap = 10) => {
  const n = stockForSize(product, size);
  if (n === null) return cap;
  return Math.max(0, Math.min(cap, n));
};
