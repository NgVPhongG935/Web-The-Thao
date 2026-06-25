"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { totalQtyForLine } from "@/lib/inventory";
import type { CartItem } from "@/lib/types";

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  addItem: (item: Omit<CartItem, "quantity">, stock?: number) => boolean;
  removeItem: (productId: string, size: string) => void;
  updateQuantity: (
    productId: string,
    size: string,
    quantity: number,
    stock?: number,
  ) => boolean;
  clearCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  getTotalItems: () => number;
  getTotalPrice: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      addItem: (item, stock) => {
        const state = get();
        const existing = state.items.find(
          (i) => i.productId === item.productId && i.size === item.size,
        );
        const totalAfterAdd =
          totalQtyForLine(state.items, item.slug, item.size) + 1;

        if (stock !== undefined && totalAfterAdd > stock) {
          return false;
        }

        const nextLineQty = existing ? existing.quantity + 1 : 1;

        set({
          items: existing
            ? state.items.map((i) =>
                i.productId === item.productId && i.size === item.size
                  ? { ...i, quantity: nextLineQty, stock: stock ?? i.stock }
                  : i,
              )
            : [...state.items, { ...item, quantity: 1, stock }],
          isOpen: true,
        });
        return true;
      },

      removeItem: (productId, size) => {
        set((state) => ({
          items: state.items.filter(
            (i) => !(i.productId === productId && i.size === size),
          ),
        }));
      },

      updateQuantity: (productId, size, quantity, stock) => {
        if (quantity <= 0) {
          get().removeItem(productId, size);
          return true;
        }

        const state = get();
        const current = state.items.find(
          (i) => i.productId === productId && i.size === size,
        );
        if (!current) return false;

        const totalAfter =
          totalQtyForLine(state.items, current.slug, current.size, current) +
          quantity;

        if (stock !== undefined && totalAfter > stock) {
          return false;
        }

        set({
          items: state.items.map((i) =>
            i.productId === productId && i.size === size ? { ...i, quantity } : i,
          ),
        });
        return true;
      },

      clearCart: () => set({ items: [] }),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),

      getTotalItems: () =>
        get().items.reduce((sum, item) => sum + item.quantity, 0),

      getTotalPrice: () =>
        get().items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    }),
    {
      name: "sportkick-cart",
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
