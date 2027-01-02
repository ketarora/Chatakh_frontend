import { createContext, useContext, useEffect, useState } from "react";
import { maxBuyable } from "../utils/stock";

const CartContext = createContext();

const lineKey = (p) => `${p._id}__${p.size || "OS"}`;

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem("cart");
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // persist cart
  useEffect(() => {
    try {
      localStorage.setItem("cart", JSON.stringify(cart));
    } catch { /* storage full / private mode */ }
  }, [cart]);

  const addToCart = (product) => {
    const room = maxBuyable(product, product.size);
    if (room <= 0) return false;
    const qty = Math.min(room, Math.max(1, product.qty || 1));
    setCart((prevCart) => {
      const key = lineKey(product);
      const exists = prevCart.find((p) => lineKey(p) === key);

      if (exists) {
        return prevCart.map((p) =>
          lineKey(p) === key
            ? { ...p, qty: Math.min(room, (p.qty || 1) + qty) }
            : p
        );
      }

      return [...prevCart, { ...product, qty }];
    });
  };

  const removeFromCart = (id, size) => {
    setCart((prev) =>
      prev.filter((p) => (size ? lineKey(p) !== `${id}__${size}` : p._id !== id))
    );
  };

  const updateQty = (id, size, delta) => {
    setCart((prev) =>
      prev.map((p) =>
        lineKey(p) === `${id}__${size || "OS"}`
          ? { ...p, qty: Math.max(1, Math.min(maxBuyable(p, p.size), (p.qty || 1) + delta)) }
          : p
      )
    );
  };

  const clearCart = () => {
    setCart([]);
    try { localStorage.removeItem("cart"); } catch { /* ignore */ }
  };

  return (
    <CartContext.Provider
      value={{ cart, addToCart, removeFromCart, updateQty, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
