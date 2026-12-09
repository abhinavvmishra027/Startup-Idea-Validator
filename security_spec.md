# Startup Idea Validator — Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Multi-Tenant Isolation**: Every document lives under `/users/{userId}` and carries `ownerId == request.auth.uid`. Cross-user `get`, `list`, `create`, `update`, or `delete` is impossible.
2. **Email Verification Gate**: All authenticated read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**: Child documents (`analyses`, `canvases`, `canvasBackups`, `competitors`, `interviewQuestions`, `interviewSessions`, `validations`, `reports`, `validationAudits`) MUST reference an `ideaId` that exists in `/users/{userId}/ideas/{ideaId}` (or is created in the same atomic batch via `existsAfter`). `interviewInsights` MUST either reference an existing `ideaId` or `'all'` for workspace-wide cross-idea analysis.
4. **Immutable Ownership, Audit Logs & Creation Timestamps**: `id`, `ownerId`, `ideaId`, and `createdAt` cannot be modified after creation. `validationAudits` and `interviewInsights` are immutable (`allow update: if false`). Server-enforced `request.time` is required for `createdAt` (create) and `updatedAt` (update).
5. **Privilege Escalation Prevention**: `UserProfile.role` is locked to `'Founder'` on creation and immutable on updates.
6. **Bounded Strings & Lists**: Every string field enforces strict `.size()` caps and every array enforces a `.size() <= MAX` cap to prevent Denial-of-Wallet storage abuse.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Cross-Tenant Idea Read**: User B attempts `get(/users/userA/ideas/idea-1)`.
2. **Cross-Tenant List Scraping**: User B attempts `list(/users/userA/ideas)`.
3. **Unverified Email Spoof**: User with `email_verified: false` attempts `create` on `/users/uid/ideas/idea-1`.
4. **OwnerId Spoofing on Create**: User A attempts to create `/users/userA/ideas/idea-2` with `ownerId: "userB"`.
5. **Shadow / Ghost Field Injection**: User A creates an idea or insight report with an extra undocumented field `isAdmin: true`.
6. **Self-Assigned Role Escalation**: User A creates `/users/userA` with `role: "Admin"` or updates `role` to `"Admin"`.
7. **Orphaned Child Record**: User A creates `/users/userA/validations/val-1` or `/users/userA/validationAudits/aud-1` referencing non-existent `ideaId: "missing-idea"`.
8. **ID Poisoning Attack**: User A creates `/users/userA/ideas/..%2Fadmin` or a 500-char document ID.
9. **Client Timestamp Forgery**: User A creates an idea or audit log with a forged `createdAt` instead of `serverTimestamp()` (`request.time`).
10. **Immutable Field / Audit Mutation**: User A updates an `InterviewSession` to reassign `ideaId`, or attempts to `update` a `validationAudits` entry.
11. **Value Poisoning / Oversized Payload**: User A updates `CompetitorEntry.priceScore` to `999` or injects a 50KB string into `analysisSummary`.
12. **PII Directory Scraping**: Any user attempts `list(/users)` to enumerate emails.
