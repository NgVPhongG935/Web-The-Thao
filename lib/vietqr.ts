const BANK_ID = "MB";
const ACCOUNT_NO = "0123456789";
const ACCOUNT_NAME = "SPORTKICK STORE";

export function buildVietQrUrl(amount: number, phone: string) {
  const memo = encodeURIComponent(`SPORTKICK ${phone.replace(/\D/g, "")}`);
  const name = encodeURIComponent(ACCOUNT_NAME);
  return `https://img.vietqr.io/image/${BANK_ID}-${ACCOUNT_NO}-compact2.png?amount=${amount}&addInfo=${memo}&accountName=${name}`;
}

export const VIETQR_BANK_LABEL = "MB Bank · 2100609032005 · SPORTKICK STORE";
