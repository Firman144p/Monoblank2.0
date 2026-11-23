# MonoDesk Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `users/{userId}` and its subcollections (`notes`, `routines`, `projects`, `transactions`, `categoryBudgets`) is strictly readable and writable only when `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
2. **Identity & Immutable Fields**: `userId`, `id`, and `createdAt` must match the authenticated owner and path on creation and cannot be mutated on update.
3. **Server Timestamp Enforcement**: `createdAt` (on create) and `updatedAt` (on create & update) must equal `request.time`.
4. **Strict Key & Volumetric Boundaries**: Every create validates exact required and allowed keys (`hasAll` + `hasOnly`), and every update uses `affectedKeys().hasOnly(...)` paired with the entity validation helper.
5. **Path Variable Hardening**: Every single-document target operation enforces `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: `request.auth == null` on `/users/u1/notes/n1`.
2. **Unverified email write**: `request.auth.token.email_verified == false` on `/users/u1/notes/n1`.
3. **Cross-user PII read**: User `u2` attempting `get` on `/users/u1`.
4. **Cross-user subcollection list**: User `u2` attempting `list` on `/users/u1/transactions`.
5. **Identity spoofing on create**: User `u1` creating note with `userId: "u2"`.
6. **Shadow / Ghost field injection**: User `u1` creating project with extra field `isAdmin: true`.
7. **ID poisoning**: Document ID exceeding 128 chars or containing `../` on `/users/u1/notes/...`.
8. **Oversized content (Denial of Wallet)**: Note `content` > 8000 characters.
9. **Client-forged timestamp**: `createdAt` set to past/future string instead of `request.time`.
10. **Immutable field tampering**: Updating `createdAt` or `userId` on an existing transaction.
11. **Invalid enum / negative finance amount**: Creating transaction with `amount: -5000` or `type: "crypto"`.
12. **Unbounded array injection**: Routine `completedDates` with > 90 entries or non-string first element.
