# Security Specification (Firestore Rules)

## Data Invariants
1. Public showcase settings live strictly at `/portfolio/main`; no other document ID in `/portfolio` can be read or created, and collection listing on `/portfolio` is denied.
2. Only verified administrators (`request.auth.token.email_verified == true` and email `pricianeoliveira85@gmail.com` or `/admins/{uid}` entry) can write to `/portfolio/main` or `/projects/{projectId}`, or read/delete `/contactMessages/{messageId}`.
3. Public visitors can read `/portfolio/main`, list/get `/projects` where `visible == true`, list/get `/reviews` where `visible == true`, list/get `/pollVotes` with valid `option`, and create strictly schema-validated documents in `/contactMessages`, `/pollVotes`, and `/reviews` (with `visible == true`).
4. All string lengths, URL patterns (`^https?://.+`), state UF patterns (`^[A-Z]{2}$`), enum values, ratings (1–5), and server timestamps (`request.time`) are enforced on every write.
5. `contactMessages` contains PII (`senderEmail`, `senderWhatsapp`) and is strictly write-once for visitors and read/delete-only for verified admins.
6. `createdAt` is immutable after creation across all mutable collections.
7. `analyticsEvents` stores strictly anonymous, non-PII interaction events (no IP addresses, no personal names, no media capture) and is write-once publicly with admin-only read/delete.

## Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated write to `/portfolio/main` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) claiming admin email -> `PERMISSION_DENIED`.
3. Non-admin authenticated user creating `/projects/test1` -> `PERMISSION_DENIED`.
4. Unauthenticated or non-admin `get` or `list` on `/contactMessages` or `/analyticsEvents` -> `PERMISSION_DENIED`.
5. Shadow field (`isAdmin: true` or `ipAddress: "1.2.3.4"`) injected on `/reviews/r1`, `/pollVotes/v1`, or `/analyticsEvents/e1` create -> `PERMISSION_DENIED`.
6. Invalid `javascript:alert(1)` URL on `/projects/p1` -> `PERMISSION_DENIED`.
7. Oversized `comment` (> 400 chars) on `/reviews/r1` or invalid `state` (`"São Paulo"`) -> `PERMISSION_DENIED`.
8. Invalid `reviewId` (`../../evil`) -> `PERMISSION_DENIED`.
9. Client-forged `createdAt` != `request.time` on `/pollVotes/v1`, `/contactMessages/m1`, or `/analyticsEvents/e1` -> `PERMISSION_DENIED`.
10. Mutating immutable `createdAt` during `/projects/p1` or `/reviews/r1` update -> `PERMISSION_DENIED`.
11. Creating a hidden review (`visible: false`) publicly -> `PERMISSION_DENIED`.
12. Deleting `/portfolio/main` or updating a `/pollVotes` or `/analyticsEvents` doc -> `PERMISSION_DENIED`.

