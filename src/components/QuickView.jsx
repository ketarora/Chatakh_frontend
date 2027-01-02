import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { getImageUrl } from "../utils/image";
import { isOutOfStock, isSizeOutOfStock, sizesOf, firstAvailableSize, hasPartialStock } from "../utils/stock";

// Pinterest-style quick view modal: big image, save, shop.
const QuickView = ({ product, onClose }) => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { toggleWishlist, isWished } = useWishlist();
  const cardRef = useRef(null);
  const [imgIdx, setImgIdx] = useState(0);
  const [size, setSize] = useState("");

  useEffect(() => {
    if (product) setSize(firstAvailableSize(product));
  }, [product]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { onClose?.(); return; }
      // Lightweight focus trap: keep Tab inside the dialog.
      if (e.key === "Tab" && cardRef.current) {
        const focusables = cardRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    cardRef.current?.querySelector("button")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  if (!product) return null;
  const wished = isWished(product._id);
  const images = product.images?.length ? product.images : ["/img1.jpeg"];
  const sold = isOutOfStock(product);
  const sizes = sizesOf(product);
  const sizeSold = isSizeOutOfStock(product, size);
  const partial = hasPartialStock(product);
  const inStock = sizes.filter((s) => !isSizeOutOfStock(product, s));

  return (
    <div className="qv-backdrop" onClick={onClose}>
      <div
        ref={cardRef}
        className="qv-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
      >
        <button className="qv-close" onClick={onClose} aria-label="Close">✕</button>
        <div className="qv-media">
          <img
            key={images[Math.min(imgIdx, images.length - 1)]}
            src={getImageUrl(images[Math.min(imgIdx, images.length - 1)])}
            alt={product.name}
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/img1.jpeg"; }}
          />
          {images.length > 1 && (
            <div className="qv-thumbs" role="tablist" aria-label="Product images">
              {images.slice(0, 4).map((im, i) => (
                <button
                  key={i}
                  role="tab"
                  aria-selected={i === imgIdx}
                  aria-label={`Image ${i + 1}`}
                  className={i === imgIdx ? "on" : ""}
                  onClick={() => setImgIdx(i)}
                >
                  <img src={getImageUrl(im)} alt="" onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/img1.jpeg"; }} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="qv-info">
          <span className="qv-cat">{product.category || "Chatakh Edit"}</span>
          <h2>{product.name}</h2>
          {product.demo || product.price == null ? (
            <>
              <p className="qv-price">Dropping soon ✦</p>
              <p className="qv-desc">{product.description}</p>
              <div className="qv-actions">
                <a
                  className="qv-primary qv-anchor"
                  href="https://www.instagram.com/chatakh_"
                  target="_blank"
                  rel="noreferrer"
                >
                  Pre-book on DM ◍
                </a>
              </div>
              <p className="qv-note">Price reveals at launch. DM a screenshot to reserve yours.</p>
            </>
          ) : (
          <>
          <p className="qv-price">₹{product.price}{sold && <span className="pd-oos-chip">Out of stock</span>}</p>
          <p className="qv-desc">{product.description}</p>
          <div className="qv-sizes" role="group" aria-label="Select size">
            {sizes.map((s) => {
              const gone = isSizeOutOfStock(product, s);
              return (
                <button
                  key={s}
                  className={`${size === s ? "on" : ""}${gone ? " sold" : ""}`}
                  title={gone ? "Out of stock" : undefined}
                  onClick={() => setSize(s)}
                >
                  {s}
                </button>
              );
            })}
          </div>
          {sold ? (
            <p className="qv-oos">Out of stock right now — DM us to know when it's back.</p>
          ) : sizeSold ? (
            <p className="qv-oos">Size {size} is out of stock. Available in {inStock.join(", ")} — pick another size.</p>
          ) : partial ? (
            <p className="qv-size-note">Available in {inStock.join(", ")} only — other sizes are out of stock.</p>
          ) : null}
          <div className="qv-actions">
            <button className="qv-primary" disabled={sold || sizeSold || !size} onClick={() => { if (sold || sizeSold || !size) return; addToCart({ ...product, size, qty: 1 }); onClose?.(); navigate("/cart"); }}>
              {sold || sizeSold ? "Out of stock" : "Add to bag →"}
            </button>
            <button className={`qv-save ${wished ? "saved" : ""}`} onClick={() => toggleWishlist(product)}>
              {wished ? "♥ Saved" : "♡ Save"}
            </button>
          </div>
          <button className="qv-full" onClick={() => { onClose?.(); navigate(`/product/${product._id}`); }}>
            View full details
          </button>
          </>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuickView;
