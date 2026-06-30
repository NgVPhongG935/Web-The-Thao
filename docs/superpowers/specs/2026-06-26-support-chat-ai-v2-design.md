# Support Chat v2 — AI Hybrid Design Spec

**Date:** 2026-06-26  
**Project:** SPORTKICK (Next.js + PocketBase)  
**Status:** Approved (brainstorming)  
**Builds on:** `docs/superpowers/specs/2026-06-26-customer-support-chat-design.md` (v1)

## Summary

Nâng cấp chat hỗ trợ v1 thành **hybrid AI + nhân viên**: Gemini 2.0 Flash (free tier) trả lời trước các câu hỏi thường gặp với context FAQ, catalog và đơn hàng khách; không xử lý được thì escalate sang admin. Sửa bug **Invalid Date**, chuẩn hóa layout Messenger, phân biệt 3 loại bubble (khách / AI / nhân viên).

## Goals

- Trả lời khách **tức thì** 24/7 với chi phí ~$0 (Gemini free tier)
- AI tra cứu sản phẩm, giá, tồn size, đơn hàng của khách (read-only)
- Escalate linh hoạt: AI tự nhận biết + nút **Nói chuyện với nhân viên**
- Admin inbox giữ nguyên; thấy tin AI và thread cần nhân viên
- Sửa UX chat: thời gian hiển thị đúng, scroll chuẩn

## Non-Goals (v2)

- Tự sửa đơn, hoàn tiền, đổi trạng thái đơn
- Voice / đa ngôn ngữ
- Vector DB / RAG nâng cao
- Fine-tune model
- Guest chat (vẫn login required như v1)
- AI gợi ý draft cho admin (chỉ auto-reply phía khách v2)

## Locked Decisions

| Topic | Decision |
|-------|----------|
| Model | Hybrid: AI trước, human sau |
| Escalate | AI auto + nút khách chuyển nhân viên |
| Provider | Gemini 2.0 Flash via Google AI Studio (free tier) |
| Data scope | FAQ + catalog + đơn khách (read-only) |
| UI | Messenger layout + 3 bubbles + fix Invalid Date |
| AI messages | Server-only creation via API route |

---

## Implementation Order

| Phase | Feature |
|-------|---------|
| **1** | Fix `createdAt` parsing + date labels + scroll layout |
| **2** | 3 bubble types + thread status header + escalate button UI |
| **3** | PB migration (`ai` role, `escalated_to_human`) + setup script |
| **4** | `/api/support/ai-reply` + `/api/support/escalate` + Gemini context |
| **5** | Escalate logic + admin priority badge + error fallbacks |

---

## Architecture

```
Customer sendMessage (existing PB flow)
       │
       ▼
thread.escalated_to_human === false ?
       │ yes
       ▼
POST /api/support/ai-reply { threadId }
       │
       ├─ Build context (FAQ + catalog + orders)
       ├─ Call Gemini 2.0 Flash
       ├─ [ESCALATE] or low-confidence → escalate thread
       └─ Else → create support_message (sender_role: ai) via admin PB token

Customer taps "Nói chuyện với nhân viên"
       ▼
POST /api/support/escalate { threadId }
       └─ escalated_to_human = true + system message
```

**Key principle:** Client never creates `sender_role = "ai"`. Server uses `POCKETBASE_ADMIN_EMAIL` / `POCKETBASE_ADMIN_PASSWORD` (existing `.env.local` pattern).

---

## Data Model Changes (PocketBase)

### `support_threads` — new fields

| Field | Type | Notes |
|-------|------|-------|
| `escalated_to_human` | bool | default `false` |
| `escalated_at` | date | set on escalate |

### `support_messages` — extend `sender_role`

Values: `customer` | `admin` | **`ai`**

### API rules updates

- `support_messages` createRule: deny `sender_role = "ai"` from client auth; only superuser/admin token from server
- Customer/admin create rules unchanged for their roles

### Setup

`scripts/setup-support-v2-pocketbase.mjs` — patch existing collections (idempotent).

---

## AI Context Builder

**File:** `lib/support/ai/context.ts`

| Source | Content | Limit |
|--------|---------|-------|
| FAQ | Static VN copy (size, ship, đổi trả, thanh toán…) | ~2KB |
| Catalog | `products` from PB: name, slug, price, sizes in stock | Top 30 or keyword match ≤10 |
| Orders | `fetchOrdersForCurrentUser` by thread `user_id` | Last 5 orders |

**System prompt highlights:**

- Vai trò: trợ lý SPORTKICK, tiếng Việt thân thiện
- Chỉ dùng dữ liệu được cung cấp; không bịa giá/tồn kho
- Không hứa hoàn tiền / sửa đơn
- Khi không chắc hoặc khiếu nại → output `[ESCALATE]` (không trả lời dài)

**Provider:** `@google/generative-ai` SDK, model `gemini-2.0-flash`, env `GEMINI_API_KEY`.

---

## Escalation Triggers

| Trigger | Action |
|---------|--------|
| Customer taps **Nói chuyện với nhân viên** | `escalate` API |
| AI response contains `[ESCALATE]` | Set `escalated_to_human`, optional short handoff message |
| Keywords: hoàn tiền, khiếu nại, lừa đảo, kiện… | Force escalate before/after AI |
| Gemini API error / rate limit | Auto escalate + handoff message |
| Thread already `escalated_to_human` | Skip `ai-reply` |

On escalate:

- `escalated_to_human = true`, `escalated_at = now`
- Increment `unread_by_admin`
- Optional system message: *"Đã chuyển cho nhân viên SPORTKICK. Vui lòng chờ trong giờ làm việc."*

---

## Customer UX

### Layout

- Messages: **oldest top → newest bottom**
- Input fixed at bottom; auto `scrollTop = scrollHeight` on new messages
- Day separators: Hôm nay / Hôm qua / weekday date

### Invalid Date fix

- `mapMessage`: normalize `createdAt` from `r.created` (ISO string)
- Realtime subscription records: same mapper; guard `Number.isNaN(Date.parse())` → use `new Date().toISOString()` as last resort + log server-side
- `groupMessagesByDay`: skip invalid with fallback label "Hôm nay"

### Bubbles

| `sender_role` | Align | Style | Label |
|---------------|-------|-------|-------|
| `customer` | Right | `bg-primary` | — |
| `ai` | Left | muted + accent border | Trợ lý AI |
| `admin` | Left | muted | Nhân viên |

### Header states

- AI mode: *"Trợ lý AI SPORTKICK đang hỗ trợ"*
- Human mode: *"Nhân viên sẽ phản hồi sớm"*

### Escalate button

- Visible when `!escalated_to_human`
- Label: **Nói chuyện với nhân viên**
- Hidden/disabled after escalate

### Post-send flow

After successful `sendMessage` (customer):

```ts
if (!thread.escalatedToHuman) {
  await fetch("/api/support/ai-reply", { method: "POST", body: { threadId } });
}
```

Show typing indicator *"Trợ lý AI đang soạn..."* while waiting.

---

## Admin UX

- Inbox list unchanged; AI threads show last preview normally
- Escalated threads: badge **Cần nhân viên** (sort escalated first, then `-last_message_at` client-side)
- Chat pane: AI bubbles labeled **AI** (left, distinct from admin)
- Admin replies with existing `sender_role = admin`

---

## API Routes

### `POST /api/support/ai-reply`

**Auth:** logged-in user; `thread.user_id === auth.id`

**Body:** `{ threadId: string }`

**Steps:**

1. Load thread; abort if `escalated_to_human`
2. Load last N messages for conversation history
3. Build context (FAQ + catalog + orders)
4. Call Gemini
5. Parse response; escalate or create AI message
6. Update thread preview + unread counters

**Rate limit:** 10 requests / user / minute (in-memory or simple timestamp map)

### `POST /api/support/escalate`

**Auth:** same as above

**Body:** `{ threadId: string }`

**Steps:** set escalate fields, system message, notify admin unread

---

## File Layout

```
lib/support/
  types.ts              — + ai sender, escalated fields on thread
  messages.ts           — fix createdAt mapping
  threads.ts            — escalate helpers
  ai/
    prompt.ts           — system prompt template
    faq.ts              — static FAQ
    context.ts          — build Gemini input
    gemini.ts           — SDK wrapper
    escalate.ts         — keyword + [ESCALATE] parser

app/api/support/
  ai-reply/route.ts
  escalate/route.ts

components/support/
  SupportMessageBubble.tsx  — 3 variants
  SupportChatPanel.tsx      — header state, escalate btn, ai typing
  SupportChatWidget.tsx     — unchanged mount

scripts/setup-support-v2-pocketbase.mjs
```

---

## Error Handling

| Case | Behavior |
|------|----------|
| Missing `GEMINI_API_KEY` | Log warning; auto-escalate on first customer message |
| Gemini 429/5xx | Escalate + toast *"Đang chuyển nhân viên"* |
| Invalid thread / not owner | 403 |
| PB patch not run | Toast + setup script hint |
| AI hallucination risk | Prompt + chỉ inject verified catalog/orders |

---

## Security

- `GEMINI_API_KEY` never exposed to client
- AI messages only via server PB admin auth
- Context scoped to thread owner's `user_id` only
- Sanitize customer message before prompt (strip control chars)
- No PII in logs

---

## Environment

```env
GEMINI_API_KEY=...          # Google AI Studio
# existing:
POCKETBASE_ADMIN_EMAIL=...
POCKETBASE_ADMIN_PASSWORD=...
NEXT_PUBLIC_POCKETBASE_URL=...
```

---

## Testing

| Case | Expected |
|------|----------|
| "Giày Phantom còn size 42 không?" | AI cites catalog if in stock |
| "Đơn SK-xxx của tôi sao rồi?" | AI reads order status |
| Tap escalate | AI stops; admin badge |
| "Tôi muốn hoàn tiền" | Auto escalate |
| Gemini down | Handoff message; admin notified |
| Timestamps | No "Invalid Date" |
| Admin replies after escalate | Normal admin bubble |
| Customer message while escalated | No AI call |

---

## Migration / Rollout

1. `node scripts/setup-support-v2-pocketbase.mjs`
2. Add `GEMINI_API_KEY` to `.env.local`
3. Deploy phases 1→5 in order
4. Update `note` with v2 setup + env

Existing v1 threads: `escalated_to_human = false` → AI enabled by default.

---

## Open Decisions (resolved)

| Question | Decision |
|----------|----------|
| AI role? | Hybrid |
| Escalate? | Auto + manual button |
| Provider? | Gemini 2.0 Flash free |
| Data? | FAQ + catalog + orders read-only |
| UI? | 3 bubbles + date fix |
| Who creates AI messages? | Server only |
