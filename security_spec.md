# StudyAgent AI — Security Specification

## 1. Data Invariants
1. Every document lives under `/users/{userId}` and is readable/writable strictly by its authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. PII (`email`) resides only in `/users/{userId}` with no `list` permission and no cross-user `get` permission.
3. Immutable ownership (`uid` / `userId`) and creation timestamps (`createdAt`, `redeemedAt`, `completedAt`) cannot be modified after creation.
4. All timestamps (`createdAt`, `updatedAt`, `redeemedAt`, `completedAt`) must equal `request.time`.
5. `StudyBlock.rewardClaimed` can only transition `false -> true` (never reset to `false`), preventing infinite token farming by toggling completion status.
6. `Redemption` and `FocusSession` records are append-only (no `update` or `delete` from clients).
7. Every string field enforces strict `.size()` caps to prevent resource-exhaustion payloads.

## 2. Dirty Dozen Payloads (Must Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/alice`
2. Authenticated `bob` reading `/users/alice` (PII leak attempt)
3. Authenticated `alice` creating `/users/alice` with `email_verified: false` (spoof attempt)
4. Authenticated `alice` creating `/users/alice` with an extra shadow field `isAdmin: true`
5. Authenticated `alice` updating `/users/alice` changing `uid` or `createdAt`
6. Authenticated `alice` updating `/users/alice` setting `tokens: -50` or `tokens: 99999999`
7. Authenticated `bob` listing `/users/alice/blocks`
8. Authenticated `alice` creating a `StudyBlock` with `userId: "bob"` (identity spoofing)
9. Authenticated `alice` updating a `StudyBlock` flipping `rewardClaimed: true -> false`
10. Authenticated `alice` creating a `NotePage` with a 150-char poisoned ID containing spaces/symbols
11. Authenticated `alice` creating a `NotePage` with `content` length > 50,000 chars or `inkPaths` > 80,000 chars
12. Authenticated `alice` updating or deleting an append-only `Redemption` or `FocusSession` document
