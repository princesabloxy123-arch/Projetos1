# Security Specification (Firestore Rules)

## Data Invariants
1. Public showcase settings live strictly at `/portfolio/main`; no other document ID in `/portfolio` can be read or created, and collection listing on `/portfolio` is denied.
2. Only verified administrators (`request.auth.token.email_verified == true` and email `pricianeoliveira85@gmail.com` or `/admins/{uid}` entry) can write to `/portfolio/main` or `/projects/{projectId}`.
3. Public visitors can read `/portfolio/main` and list/get only `/projects` where `visible == true`.
4. All string lengths, URL patterns (`^https?://.+`), enum values (`side`, `previewMode`), and server timestamps (`request.time`) are enforced on every write.
5. `createdAt` on `/projects/{projectId}` is immutable after creation.

## Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated write to `/portfolio/main` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) claiming admin email -> `PERMISSION_DENIED`.
3. Non-admin authenticated user creating `/projects/test1` -> `PERMISSION_DENIED`.
4. Creating `/portfolio/other` instead of `/portfolio/main` -> `PERMISSION_DENIED`.
5. Shadow field (`isAdmin: true`) injected on `/projects/p1` create -> `PERMISSION_DENIED`.
6. Invalid `javascript:alert(1)` URL on `/projects/p1` -> `PERMISSION_DENIED`.
7. Oversized `title` (> 80 chars) on `/projects/p1` -> `PERMISSION_DENIED`.
8. Invalid `projectId` (`../../evil`) -> `PERMISSION_DENIED`.
9. Client-forged `updatedAt` != `request.time` -> `PERMISSION_DENIED`.
10. Mutating immutable `createdAt` during `/projects/p1` update -> `PERMISSION_DENIED`.
11. Public list query without `where('visible', '==', true)` returning hidden projects -> `PERMISSION_DENIED`.
12. Deleting `/portfolio/main` -> `PERMISSION_DENIED`.
