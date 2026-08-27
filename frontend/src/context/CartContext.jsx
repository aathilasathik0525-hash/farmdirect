import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('farmdirect_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('farmdirect_cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product, quantity = 10) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const updateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
  };

  // Price calculations
  const totalFarmerAmount = cart.reduce(
    (sum, item) => sum + item.product.farmerPrice * item.quantity,
    0
  );

  const totalCollectionCharges = cart.reduce(
    (sum, item) => sum + (item.product.priceBreakdown?.collectionCharge || 1) * item.quantity,
    0
  );

  const totalPackagingCharges = cart.reduce(
    (sum, item) => sum + (item.product.priceBreakdown?.packagingCharge || 2) * item.quantity,
    0
  );

  const totalTransportCharges = cart.reduce(
    (sum, item) => sum + (item.product.priceBreakdown?.transportCharge || 5) * item.quantity,
    0
  );

  const totalPlatformFees = cart.reduce(
    (sum, item) => sum + (item.product.priceBreakdown?.platformFee || 1) * item.quantity,
    0
  );

  const totalIntermediaryCharges =
    totalCollectionCharges + totalPackagingCharges + totalTransportCharges + totalPlatformFees;

  const totalAmount = totalFarmerAmount + totalIntermediaryCharges;

  const totalItemCount = cart.reduce((count, item) => count + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        itemCount: cart.length,
        totalItemCount,
        totalFarmerAmount,
        totalCollectionCharges,
        totalPackagingCharges,
        totalTransportCharges,
        totalPlatformFees,
        totalIntermediaryCharges,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
