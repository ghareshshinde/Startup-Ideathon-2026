# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Baseline:** Every collection outside explicitly authorized paths is denied (`allow read, write: if false;`).
2. **Strict Ownership Isolation:** All workspace documents (`/users/{userId}`, `/members/{memberId}`, `/papers/{paperId}`, `/items/{itemId}`, `/billing/{recordId}`) belong strictly to the authenticated user (`request.auth.uid == userId && incoming().ownerId == request.auth.uid`).
3. **Verified Identity for Mutations:** Every write (`create`, `update`, `delete`) requires `request.auth != null && request.auth.token.email_verified == true`.
4. **Master Gate Parent Existence:** All subcollections (`members`, `papers`, `items`, `billing`) require the parent `/users/{userId}` document to exist with `ownerId == request.auth.uid`.
5. **Strict Keys, Types & Bounds:** Every string field has explicit `.size()` bounds; every ID path parameter passes `isValidId()`; `createdAt` and `ownerId` are immutable after creation; `createdAt`/`updatedAt` must equal `request.time`.
6. **Zero PII & Raw Media Storage:** Raw document photos, full PAN/Aadhaar/card/account numbers, and email addresses are never stored in Firestore schemas.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unauthenticated Read:** `get(/users/alice)` with `request.auth == null`.
2. **Cross-Tenant Read:** `get(/users/alice/papers/p1)` as `bob` (`uid: "bob"`).
3. **Cross-Tenant List Scraping:** `list(/users/alice/items)` as `bob`.
4. **Identity Spoofing on Create:** `create(/users/alice/members/m1)` as `bob` with `{ ownerId: "alice", ... }`.
5. **UID Mismatch in Payload:** `create(/users/bob/members/m1)` as `bob` with `{ ownerId: "alice", ... }`.
6. **Unverified Email Write:** `create(/users/bob)` as `bob` with `email_verified: false`.
7. **Shadow / Ghost Field Injection:** `create(/users/bob)` with `{ ownerId: "bob", plan: "free", isAdmin: true, createdAt: request.time, updatedAt: request.time }`.
8. **ID Poisoning:** `create(/users/bob/papers/bad$id..)` or >128 char doc ID.
9. **String Overflow (Denial of Wallet):** `create(/users/bob/papers/p1)` with `say` > 400 chars or `title` > 120 chars.
10. **Immortal Field Tampering:** `update(/users/bob/papers/p1)` modifying `ownerId` or `createdAt`.
11. **Forged Client Timestamp:** `create(/users/bob/items/i1)` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
12. **Orphan Subcollection Write:** `create(/users/bob/papers/p1)` before parent `/users/bob` exists.
