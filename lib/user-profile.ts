import pb, { refreshAuth } from "@/lib/pocketbase";
import { useCustomerProfileStore } from "@/lib/store/customer-profile";
import { mapVipProfile } from "@/lib/vip/user";
import type { RecordModel } from "pocketbase";

import type { VipTier } from "@/lib/vip/tiers";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  role: string;
  vipTier: VipTier;
  lifetimeSpend: number;
  vipLocked: boolean;
  vipPercent: number;
}

export interface UpdateUserProfileResult {
  profile: UserProfile;
  savedRemote: boolean;
}

function asTrimmedText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value).trim();
  return String(value).trim();
}

function normalizeProfilePhone(value: unknown): string {
  let digits = asTrimmedText(value).replace(/\D/g, "");
  if (digits.length === 9) digits = `0${digits}`;
  return digits;
}

function mergeWithLocalProfile(base: UserProfile): UserProfile {
  const local = useCustomerProfileStore.getState().getProfile(base.id);
  if (!local) return base;
  return {
    ...base,
    name: local.name || base.name,
    phone: local.phone || base.phone,
    address: local.address || base.address,
  };
}

export function mapUserProfile(record: RecordModel | null): UserProfile | null {
  if (!record?.id) return null;
  const vip = mapVipProfile(record);
  const base: UserProfile = {
    id: record.id,
    name: asTrimmedText(record.name) || "Khách hàng",
    email: asTrimmedText(record.email),
    phone: normalizeProfilePhone(record.phone),
    address: asTrimmedText(record.address),
    role: asTrimmedText(record.role) || "user",
    vipTier: vip.vipTier,
    lifetimeSpend: vip.lifetimeSpend,
    vipLocked: vip.vipLocked,
    vipPercent: vip.vipPercent,
  };
  return mergeWithLocalProfile(base);
}

export function getCurrentUserProfile(): UserProfile | null {
  if (!pb.authStore.isValid) return null;
  return mapUserProfile(pb.authStore.record);
}

export async function loadCurrentUserProfile(): Promise<UserProfile | null> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return null;
  const userId = pb.authStore.record.id as string;
  await refreshAuth();
  let record = pb.authStore.record;
  try {
    record = await pb.collection("users").getOne(userId);
    pb.authStore.save(pb.authStore.token, record);
  } catch {
    // Dùng authStore nếu getOne thất bại
  }
  return mapUserProfile(record);
}

export async function updateUserProfile(data: {
  name: string;
  phone: string;
  address: string;
}): Promise<UpdateUserProfileResult> {
  const profile = getCurrentUserProfile();
  if (!profile) throw new Error("Chưa đăng nhập");

  const normalized = {
    name: data.name.trim(),
    phone: data.phone.replace(/\D/g, ""),
    address: data.address.trim(),
  };

  useCustomerProfileStore.getState().setProfile(profile.id, normalized);

  try {
    const updated = await pb.collection("users").update(profile.id, normalized);
    pb.authStore.save(pb.authStore.token, updated);
    return {
      profile: mergeWithLocalProfile(mapUserProfile(updated)!),
      savedRemote: true,
    };
  } catch {
    try {
      const updated = await pb.collection("users").update(profile.id, {
        name: normalized.name,
      });
      pb.authStore.save(pb.authStore.token, updated);
      return {
        profile: mergeWithLocalProfile({
          ...mapUserProfile(updated)!,
          phone: normalized.phone,
          address: normalized.address,
        }),
        savedRemote: false,
      };
    } catch {
      return {
        profile: {
          ...profile,
          ...normalized,
        },
        savedRemote: false,
      };
    }
  }
}

export function customerPrefillFromProfile(profile: UserProfile | null) {
  return {
    name: profile?.name ?? "",
    email: profile?.email ?? "",
    phone: profile?.phone ?? "",
    address: profile?.address ?? "",
  };
}
