import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "../api/axios";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { getImageUrl } from "../utils/image";
import { PageLoader } from "../components/Loader";
import ProductCard from "../components/ProductCard";
import { DEFAULT_SHIPPING_CHARGE, FREE_SHIPPING_THRESHOLD } from "../utils/shipping";
import { isOutOfStock, isSizeOutOfStock, maxBuyable, sizesOf, firstAvailableSize, hasPartialStock } from "../utils/stock";

// Smart relatedness: collection > category > subtype > price band > shared words.
const scoreRelated = (p, base) => {
  let s = 0;
  if (base.mainCollection && (p.mainCollection || "").toLowerCase() === base.mainCollection.toLowerCase()) s += 3;
  if (base.category && (p.category || "").toLowerCase() === base.category.toLowerCase()) s += 2;
  if (base.subcategory && p.subcategory && p.subcategory.toLowerCase() === base.subcategory.toLowerCase()) s += 2;
  if (base.price && p.price) {
    if (Math.abs(p.price - base.price) / base.price <= 0.3) s += 1;
  }
  const words = `${base.name || ""} ${base.description || ""}`.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 4);
  const hay = `${p.name || ""} ${p.description || ""}`.toLowerCase();
  s += Math.min(2, new Set(words.filter((w) => hay.includes(w))).size);
  return s;
};

const reasonFor = (p, base) => {
  if (base.mainCollection && (p.mainCollection || "").toLowerCase() === base.mainCollection.toLowerCase()) return "Same collection";
  if (base.category && (p.category || "").toLowerCase() === base.category.toLowerCase()) return "Same vibe";
  return "Pairs well";
};

const ProductDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { toggleWishlist, isWished } = useWishlist();

  const [product, setProduct] = useState(null);
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [imgIdx, setImgIdx] = useState(0);
  const [showGuide, setShowGuide] = useState(false);
  const [pin, setPin] = useState("");
  const [pinEta, setPinEta] = useState(null);
  const [failed, setFailed] = useState(false);
  const [showAdded, setShowAdded] = useState(false);
  const [related, setRelated] = useState([]);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setProduct(null);
    setImgIdx(0);
    setQty(1);
    setSize("");
    setRelated([]);
    api.get(`/api/products/${id}`)
      .then((res) => {
        if (!alive) return;
        const prod = res.data;
        setProduct(prod);
        setSize(firstAvailableSize(prod));
        // Pull the catalogue once, rank by relatedness, keep top 4.
        api.get("/api/products?limit=60").then((r) => {
          if (!alive) return;
          const arr = Array.isArray(r.data) ? r.data : [];
          setRelated(
            arr
              .filter((p) => p._id !== prod._id)
              .map((p) => ({ p, s: scoreRelated(p, prod), r: reasonFor(p, prod) }))
              .sort((a, b) => b.s - a.s)
              .slice(0, 4)
          );
        }).catch(() => { /* related is a bonus, never a blocker */ });
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [id]);

  if (failed) {
    return (
      <div className="cart-page">
        <div className="empty-box">
          <p className="empty-face">(◕︵◕)</p>
          <h3>This look wouldn't load</h3>
          <p>Network hiccup or the piece moved. Try again — the good stuff is worth it.</p>
          <div className="nf-actions">
            <button className="btn-primary" onClick={() => window.location.reload()}>Retry →</button>
            <Link to="/collections" className="back-link">or browse everything</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="cart-page">
        <PageLoader label="Opening the look" />
      </div>
    );
  }

  const wished = isWished(product._id);
  const soldOut = isOutOfStock(product);
  const sizes = sizesOf(product);
  const sizeSold = isSizeOutOfStock(product, size);
  const partial = hasPartialStock(product);
  const inStock = sizes.filter((s) => !isSizeOutOfStock(product, s));
  const buyable = maxBuyable(product, size);
  const images = product.images?.length ? product.images : ["/img1.jpeg"];
  const prev = () => setImgIdx((i) => (i === 0 ? images.length - 1 : i - 1));
  const next = () => setImgIdx((i) => (i === images.length - 1 ? 0 : i + 1));

  return (
    <div className="pd-page">
      <div className="pd-crumb">
        <button onClick={() => navigate(-1)}>← Back</button>
        <span>/</span>
        {["men", "women", "couple"].includes((product.category || "").toLowerCase()) ? (
          <Link to={`/collections?category=${product.category.toLowerCase()}`}>{product.category}</Link>
        ) : (
          <Link to="/collections">{product.category || "Collection"}</Link>
        )}
      </div>

      <div className="pd-grid">
        <div className="pd-gallery">
          <div className="pd-main">
            <img src={getImageUrl(images[imgIdx])} alt={product.name} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/img1.jpeg"; }} />
            {images.length > 1 && (
              <>
                <button className="pd-arrow left" onClick={prev} aria-label="Previous">‹</button>
                <button className="pd-arrow right" onClick={next} aria-label="Next">›</button>
                <span className="pd-count">{imgIdx + 1} / {images.length}</span>
              </>
            )}
            <button className={`pd-wish ${wished ? "saved" : ""}`} onClick={() => toggleWishlist(product)}>
              {wished ? "♥ Saved" : "♡ Save"}
            </button>
          </div>
          {images.length > 1 && (
            <div className="pd-thumbs">
              {images.map((im, i) => (
                <button key={i} className={i === imgIdx ? "on" : ""} onClick={() => setImgIdx(i)}>
                  <img src={getImageUrl(im)} alt="" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/img1.jpeg"; }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pd-info">
          <span className="qv-cat">{product.category || "Chatakh Edit"}</span>
          <h1>{product.name}</h1>
          <p className="pd-price">₹{product.price}{soldOut && <span className="pd-oos-chip">Out of stock</span>}</p>
          <p className="pd-ship">{product.price >= FREE_SHIPPING_THRESHOLD ? "✦ Free shipping" : `+ ₹${product.shippingCharge || DEFAULT_SHIPPING_CHARGE} shipping`}</p>

          <label className="pd-label">Select Size</label>
          <div className="pd-sizes">
            {sizes.map((s) => {
              const gone = isSizeOutOfStock(product, s);
              return (
                <button
                  key={s}
                  className={`${size === s ? "on" : ""}${gone ? " sold" : ""}`}
                  title={gone ? "Out of stock" : undefined}
                  onClick={() => { setSize(s); setQty(1); }}
                >
                  {s}
                </button>
              );
            })}
            <button className="pd-guide-link" onClick={() => setShowGuide((g) => !g)}>
              📏 {showGuide ? "Hide guide" : "Size guide"}
            </button>
          </div>

          {partial && !sizeSold && (
            <p className="pd-size-note">✦ Available in <b>{inStock.join(", ")}</b> only — other sizes are out of stock.</p>
          )}

          {showGuide && (
            <div className="pd-guide">
              <table>
                <thead><tr><th>Size</th><th>Bust (in)</th><th>Waist (in)</th><th>Hip (in)</th></tr></thead>
                <tbody>
                  {[["S", "32–33", "26–27", "35–36"], ["M", "34–35", "28–29", "37–38"], ["L", "36–37", "30–31", "39–40"], ["XL", "38–40", "32–34", "41–43"], ["XXL", "41–43", "35–37", "44–46"]].map((r) => (
                    <tr key={r[0]} className={size === r[0] ? "on" : ""}>
                      <td><b>{r[0]}</b></td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>Indicative chart — between sizes? Size up for festive comfort.</p>
            </div>
          )}

          {soldOut || sizeSold ? (
            <p className="pd-oos">
              {sizeSold && !soldOut
                ? <>✦ Size {size} is out of stock. Available in <b>{inStock.join(", ")}</b> — please pick another size.</>
                : <>✦ Out of stock right now — <a href="https://www.instagram.com/chatakh_" target="_blank" rel="noreferrer">DM us</a> to know when it's back.</>}
            </p>
          ) : (
            <>
              <label className="pd-label">Quantity</label>
              <div className="pd-qty">
                <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button>
                <b>{qty}</b>
                <button onClick={() => setQty(Math.min(buyable, qty + 1))} disabled={qty >= buyable} aria-label="Increase quantity">+</button>
              </div>
              {buyable <= 3 && <p className="pd-left">Only {buyable} left in stock</p>}
            </>
          )}

          <div className="pd-actions">
            <button
              className={`qv-primary ${added ? "done" : ""}`}
              disabled={soldOut || sizeSold || !size}
              onClick={() => { if (soldOut || sizeSold || !size) return; addToCart({ ...product, size, qty }); setAdded(true); setShowAdded(true); }}
            >
              {soldOut || sizeSold ? "Out of Stock" : added ? "✓ Added to Bag" : "Add to Bag →"}
            </button>
            <button className={`qv-save ${wished ? "saved" : ""}`} onClick={() => toggleWishlist(product)}>
              {wished ? "♥" : "♡"}
            </button>
          </div>

          <div className="pd-pin">
            <label className="pd-label">Delivery pincode</label>
            <form
              className="pin-row"
              onSubmit={(e) => {
                e.preventDefault();
                if (!/^\d{6}$/.test(pin.trim())) { setPinEta({ error: "Enter a valid 6-digit pincode" }); return; }
                const fmt = (t) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
                  setPinEta({ ok: `Reaches ${pin.trim()} by ${fmt(Date.now() + 3 * 864e5)} – ${fmt(Date.now() + 5 * 864e5)} (indicative)` });
              }}
            >
              <input
                value={pin}
                onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); setPinEta(null); }}
                placeholder="e.g. 110001"
                inputMode="numeric"
                aria-label="Delivery pincode"
              />
              <button type="submit">Check</button>
            </form>
            {pinEta?.ok && <p className="pin-ok">🚚 {pinEta.ok}</p>}
            {pinEta?.error && <p className="pin-err">{pinEta.error}</p>}
          </div>

          <div className="pd-desc">
            <h3>Product Description</h3>
            <p>{product.description}</p>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <div className="pd-related">
          <p className="eyebrow" style={{ textAlign: "center" }}>✦ picked for this look</p>
          <h2>Complete the <em>look</em></h2>
          <div className="rel-grid">
            {related.map(({ p, r }) => (
              <ProductCard key={p._id} product={p} tag={r} />
            ))}
          </div>
        </div>
      )}

      {showAdded && (
        <div className="added-bar" role="status">
          <img src={getImageUrl(images[0])} alt="" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/img1.jpeg"; }} />
          <div className="added-info">
            <b>✓ Added to bag</b>
            <span>{product.name} · Size {size} × {qty}</span>
          </div>
          <button className="added-continue" onClick={() => setShowAdded(false)}>Continue shopping</button>
          <button className="added-go" onClick={() => navigate("/cart")}>Go to Bag →</button>
        </div>
      )}
    </div>
  );
};

export default ProductDetails;
