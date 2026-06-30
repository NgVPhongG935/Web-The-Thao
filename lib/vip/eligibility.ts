/** Chỉ khách hàng (không phải admin) được tham gia VIP */
export function isVipCustomerRole(role: unknown): boolean {
  return String(role ?? "user").trim() !== "admin";
}

export function isVipCustomerRecord(record: unknown): boolean {
  if (!record || typeof record !== "object") return false;
  return isVipCustomerRole((record as { role?: unknown }).role);
}
