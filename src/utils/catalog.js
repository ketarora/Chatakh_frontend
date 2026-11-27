// The Navratri edit is retired from the storefront, so anything filed under it
// must never leak back into a listing — even if an old product still carries
// the flag (the backend enum still allows "navratri" and isNavratri).
export const isRetiredEdit = (product) =>
  product?.isNavratri === true || (product?.mainCollection || "").toString().toLowerCase() === "navratri";

export const storefrontList = (data) => {
  const arr = Array.isArray(data) ? data : Array.isArray(data?.products) ? data.products : [];
  return arr.filter((p) => !isRetiredEdit(p));
};

// Products that look alike (same edit + same category + same subcategory).
const familyOf = (p) =>
  [(p.mainCollection || "-"), (p.category || "-"), (p.subcategory || "-")]
    .join("|")
    .toLowerCase();

/**
 * The backend returns products grouped by collection, so the default order
 * showed all eight men's kurtas as one wall of near-identical cards before any
 * women's piece appeared. This spreads every family evenly across the listing
 * (each card sits at the same relative position inside its own family) and then
 * repairs the few spots where two cousins still ended up side by side.
 * Deterministic, so the grid doesn't jump around between renders.
 */
export const curate = (list) => {
  const arr = Array.isArray(list) ? list : [];
  if (arr.length < 3) return [...arr];

  const families = new Map();
  arr.forEach((product, index) => {
    const key = familyOf(product);
    if (!families.has(key)) families.set(key, []);
    families.get(key).push({ product, index, key });
  });

  const placed = [];
  families.forEach((items) => {
    items.forEach((item, i) => placed.push({ ...item, at: (i + 0.5) / items.length }));
  });
  placed.sort((a, b) => a.at - b.at || a.index - b.index);

  // Swap out neighbours from the same family without creating a new pair.
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 1; i < placed.length; i += 1) {
      if (placed[i].key !== placed[i - 1].key) continue;
      let swapAt = -1;
      for (let j = i + 1; j < placed.length; j += 1) {
        if (placed[j].key === placed[i - 1].key) continue;
        if (j + 1 < placed.length && placed[j + 1].key === placed[i].key) continue;
        swapAt = j;
        break;
      }
      if (swapAt !== -1) {
        [placed[i], placed[swapAt]] = [placed[swapAt], placed[i]];
        i += 1;
      }
    }
  }

  return placed.map((item) => item.product);
};
