"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Order } from "@/lib/types";

function isUnsynced(order: Order) {
  return order.pbSynced !== true;
}

function phonesMatch(a: string, b: string) {
  const normalize = (phone: string) => {
    let digits = phone.replace(/\D/g, "");
    if (digits.length === 9) digits = `0${digits}`;
    return digits;
  };
  const left = normalize(a);
  const right = normalize(b);
  return !!left && left === right;
}

interface OrdersState {
  orders: Order[];
  addOrder: (order: Order) => void;
  rememberMyOrder: (order: Order) => void;
  getByPhone: (phone: string) => Order[];
  getForUser: (userId: string, phone?: string) => Order[];
  getMyOrders: (userId: string, phone?: string) => Order[];
  getUnsynced: () => Order[];
  hasUnsynced: () => boolean;
  removeByOrderCodes: (orderCodes: string[]) => void;
}

export const useOrdersStore = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: [],
      addOrder: (order) =>
        set((s) => ({
          orders: [{ ...order, pbSynced: false }, ...s.orders],
        })),
      rememberMyOrder: (order) =>
        set((s) => ({
          orders: [
            order,
            ...s.orders.filter((existing) => existing.orderCode !== order.orderCode),
          ],
        })),
      getByPhone: (phone) =>
        get().orders.filter((o) => phonesMatch(o.phone, phone) && isUnsynced(o)),
      getForUser: (userId, phone) =>
        get().orders.filter(
          (o) =>
            isUnsynced(o) &&
            (o.userId === userId || (!!phone && phonesMatch(o.phone, phone))),
        ),
      getMyOrders: (userId, phone) =>
        get().orders.filter(
          (o) => o.userId === userId || (!!phone && phonesMatch(o.phone, phone)),
        ),
      getUnsynced: () => get().orders.filter(isUnsynced),
      hasUnsynced: () => get().orders.some(isUnsynced),
      removeByOrderCodes: (orderCodes) => {
        const codes = new Set(orderCodes);
        set((s) => ({
          orders: s.orders.filter((o) => !codes.has(o.orderCode)),
        }));
      },
    }),
    { name: "sportkick-orders-v2", partialize: (state) => ({ orders: state.orders }) },
  ),
);
