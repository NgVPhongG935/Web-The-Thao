/** Luôn chuyển nhân viên — khiếu nại, hoàn tiền, yêu cầu người thật */
const FORCE_ESCALATE_KEYWORDS = [
  "hoàn tiền",
  "refund",
  "khiếu nại",
  "lừa đảo",
  "scam",
  "kiện",
  "báo cáo",
  "tố cáo",
  "nhân viên",
  "người thật",
  "nói chuyện với",
];

/**
 * Có một trong các từ/khóa này → Trợ lý AI tự trả lời.
 * Không khớp → chuyển admin (trừ khi dính FORCE_ESCALATE ở trên).
 */
const AI_TRIGGER_KEYWORDS = [
  "#ai",
  "trợ lý ai",
  "ai hỗ trợ",
  "chat ai",
  "xin chào",
  "chào shop",
  "chào",
  "hello",
  "hi",
  "size",
  "giày",
  "áo",
  "ao",
  "quần",
  "việt nam",
  "viet nam",
  "sản phẩm",
  "giá",
  "bao nhiêu",
  "đơn hàng",
  "mã đơn",
  "giao hàng",
  "ship",
  "vận chuyển",
  "tồn kho",
  "còn hàng",
  "hết hàng",
  "tư vấn",
  "hỏi",
  "tìm",
  "mua",
  "nike",
  "adidas",
  "puma",
  "vip",
  "giảm giá",
  "khuyến mãi",
  "thanh toán",
  "cod",
  "vietqr",
  "sportkick",
  "đá banh",
  "giày đá",
  "phantom",
  "predator",
];

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFC").trim();
}

function matchesAny(text: string, keywords: readonly string[]): boolean {
  const lower = normalize(text);
  return keywords.some((kw) => lower.includes(kw.toLowerCase()));
}

/** @deprecated dùng shouldForceEscalate */
export function shouldEscalateByKeyword(text: string): boolean {
  return shouldForceEscalate(text);
}

export function shouldForceEscalate(text: string): boolean {
  if (!text.trim()) return false;
  return matchesAny(text, FORCE_ESCALATE_KEYWORDS);
}

export function shouldRouteToAi(text: string): boolean {
  if (!text.trim()) return false;
  if (shouldForceEscalate(text)) return false;

  const secret = process.env.SUPPORT_AI_SECRET_KEY?.trim();
  if (secret && normalize(text).includes(normalize(secret))) {
    return true;
  }

  return matchesAny(text, AI_TRIGGER_KEYWORDS);
}

export function parseAiResponse(raw: string): { escalate: boolean; body: string } {
  const trimmed = raw.trim();
  if (trimmed.includes("[ESCALATE]")) {
    return { escalate: true, body: "" };
  }
  return { escalate: false, body: trimmed };
}

export const HANDOFF_MESSAGE =
  "Đã chuyển cho nhân viên SPORTKICK. Vui lòng chờ trong giờ làm việc — chúng tôi sẽ phản hồi sớm nhất.";

export const NO_AI_TRIGGER_MESSAGE =
  "Câu hỏi của bạn cần nhân viên hỗ trợ trực tiếp. Đã chuyển cho team — vui lòng chờ phản hồi.";
