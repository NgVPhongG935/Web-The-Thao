"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface StoredCustomerProfile {
  name: string;
  phone: string;
  address: string;
}

interface CustomerProfileState {
  profiles: Record<string, StoredCustomerProfile>;
  setProfile: (userId: string, data: StoredCustomerProfile) => void;
  getProfile: (userId: string) => StoredCustomerProfile | null;
}

export const useCustomerProfileStore = create<CustomerProfileState>()(
  persist(
    (set, get) => ({
      profiles: {},
      setProfile: (userId, data) =>
        set((state) => ({
          profiles: {
            ...state.profiles,
            [userId]: data,
          },
        })),
      getProfile: (userId) => get().profiles[userId] ?? null,
    }),
    { name: "sportkick-customer-profiles" },
  ),
);
