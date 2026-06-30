# Customer Support Chat — Design Spec

**Date:** 2026-06-26  
**Project:** SPORTKICK (Next.js + PocketBase)  
**Status:** Approved (brainstorming)

## Summary

Hệ thống chat hỗ trợ **realtime** giữa khách đã đăng nhập và admin: một hội thoại / user, widget nổi + tab Profile, admin inbox tập trung và shortcut từ chi tiết đơn. Tin nhắn text (≤2000 ký tự) và ảnh đính kèm. Thông báo chưa đọc **in-app** (badge), không email/Zalo.

## Goals

- Khách hỏi đáp nhanh khi mua sắm (size, đơn hàng, đổi trả…)
- Admin trả lời tập trung, thấy hội thoại chưa đọc
- Realtime qua PocketBase subscription
- Gửi ảnh minh họa (screenshot đơn, sản phẩm…)
- Mở chat từ chi tiết đơn hàng admin

## Non-Goals (v1)

- Guest chat (chưa login)
- Email / Zalo / browser push
- Nhiều thread / ticket theo chủ đề
- Thread riêng theo từng đơn hàng
- Bot / auto-reply
- Sửa / xóa tin sau khi gửi
- Typing indicator
- Phân ca nhiều admin

## Locked Decisions

| Topic | Decision |
|-------|----------|
| Participants | Logged-in customers only |
| Model | 1 `support_thread` per `user_id` |
| Realtime | PB subscription (+ polling 8s fallback) |
| Customer UI | Floating widget + `/profile?tab=support` |
| Message types | Text ≤2000 chars + optional 1 image (≤3MB) |
| Admin UI | Inbox tab + “Nhắn khách” from order detail |
| Unread | In-app badges only |

---

## Implementation Order

| Phase | Feature |
|-------|---------|
| **1** | PB collections + setup script + `lib/support/*` |
| **2** | `SupportChatPanel` + widget + Profile tab |
| **3** | Admin `SupportInbox` + tab + unread badges |
| **4** | Order detail shortcut + deep link `userId` |

---

## Data Model (PocketBase)

### Collection `support_threads`

| Field | Type | Notes |
|-------|------|-------|
| `user_id` | text | required, unique per customer |
| `customer_name` | text | snapshot |
| `customer_email` | text | snapshot |
| `last_message_at` | date | inbox sort |
| `last_message_preview` | text | ~80 chars |
| `unread_by_admin` | number | default 0 |
| `unread_by_customer` | number | default 0 |

### Collection `support_messages`

| Field | Type | Notes |
|-------|------|-------|
| `thread_id` | relation → support_threads | required |
| `sender_role` | select | `customer` \| `admin` |
| `sender_user_id` | text | required |
| `body` | text | max 2000, optional if image |
| `image` | file | optional, max 1, ≤3MB, jpeg/png/webp |
| `read_at` | date | optional audit |

Sort messages: `-id`.

---

## API Rules

### `support_threads`

| Action | Rule |
|--------|------|
| List / View | `@request.auth.id != "" && (user_id = @request.auth.id \|\| @request.auth.role = "admin")` |
| Create | `@request.auth.id != "" && (@request.body.user_id = @request.auth.id \|\| @request.auth.role = "admin")` |
| Update | `user_id = @request.auth.id \|\| @request.auth.role = "admin"` |
| Delete | `@request.auth.role = "admin"` (optional; rarely used v1) |

### `support_messages`

| Action | Rule |
|--------|------|
| List / View | Via thread access: customer own thread; admin all |
| Create | Authenticated; customer only own thread with `sender_role = "customer"`; admin with `sender_role = "admin"` and admin role |
| Update / Delete | Deny v1 |

List filter example: `thread_id = "{id}"`.

---

## Core Flows

### getOrCreateThread(userId)

1. `getList` thread where `user_id = userId`
2. If missing → `create` with name/email from `users`
3. Return thread record

### sendMessage({ threadId, body?, imageFile?, senderRole })

1. Validate: `body.trim().length ≤ 2000` OR image present
2. Upload image to `support_messages.image` if provided
3. `create` message
4. `update` thread: `last_message_at`, `last_message_preview`, increment unread counter for recipient

### markThreadRead({ threadId, asRole })

- Customer opens chat → `unread_by_customer = 0`
- Admin opens thread → `unread_by_admin = 0`

### Realtime

- On panel open: `pb.collection('support_messages').subscribe('*', { filter: 'thread_id = "..."' })`
- On close: unsubscribe
- On subscription error: poll every 8s while open

---

## Customer UX

### Floating widget

- Fixed bottom-right (avoid cart overlap on mobile)
- Badge when `unread_by_customer > 0`
- Guest click → toast + `/login?next={path}`
- Panel ~380×520px: header, message list, input, attach, send

### Profile tab

- `/profile?tab=support`
- Same `SupportChatPanel` component, full width
- Tab badge when unread > 0

### Message bubbles

- Customer: align right, primary tone
- Admin: align left, muted
- Image: thumbnail, click to open full size in new tab
- Timestamp: `HH:mm`; grouped by day label

---

## Admin UX

### Tab `support` in AdminPanel

- Desktop: inbox list | chat pane
- Mobile: list → chat with back button
- Inbox sorted `-last_message_at`
- Search by name/email
- Row shows preview + `unread_by_admin` badge
- Sidebar tab badge: sum of unread or count of threads with unread

### Order detail shortcut

- Button **Nhắn khách** in `OrderDetailView`
- Navigate `/admin?tab=support&userId={order.userId}`
- `SupportInbox` selects thread; creates empty thread if needed

---

## Architecture

```
scripts/setup-support-pocketbase.mjs

lib/support/
  threads.ts      — getOrCreateThread, listThreadsForAdmin, markRead
  messages.ts     — fetchMessages, sendMessage
  subscribe.ts    — subscribeToThread, polling fallback
  types.ts

components/support/
  SupportChatPanel.tsx    — shared chat UI
  SupportChatWidget.tsx   — bubble + drawer/panel
  SupportMessageBubble.tsx

components/profile/ProfileSupportTab.tsx
components/admin/SupportInbox.tsx

app/layout.tsx            — mount widget (not on /admin)
components/auth/ProfileContent.tsx  — support tab
components/admin/AdminPanel.tsx
components/admin/OrderDetailView.tsx
```

---

## Error Handling

| Case | Behavior |
|------|----------|
| Not logged in | Redirect login from widget |
| Missing collections | Toast + setup script hint |
| Invalid image | Toast before upload |
| Upload failure | Toast, no message created |
| Empty send | Block (no body and no image) |
| Subscription fail | Polling fallback |
| Unknown userId in admin deep link | Empty state |

---

## Testing

| Case | Expected |
|------|----------|
| Customer sends text | Admin inbox updates realtime |
| Admin replies | Customer badge + message |
| Image both ways | Thumbnail renders |
| Open chat | Unread clears for that side |
| Widget + profile tab | Same thread, synced |
| Guest widget | Login redirect |
| Order → Nhắn khách | Correct thread selected |
| First message | Auto-creates thread |

---

## Migration / Rollout

1. `node scripts/setup-support-pocketbase.mjs`
2. Phase 1–2: customer widget + profile
3. Phase 3–4: admin inbox + order shortcut
4. Update `note` with setup command

---

## Open Decisions (resolved)

| Question | Decision |
|----------|----------|
| Guest chat? | No — login required |
| Realtime? | PB subscription |
| Widget vs profile? | Both, same thread |
| Images? | Yes, 1 per message |
| Admin layout? | Inbox + order shortcut |
| Notifications? | In-app badges only |
