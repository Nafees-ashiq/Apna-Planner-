# Security Specification — Apna Planner Firestore Rules (Phase 0)

## 1. Data Invariants
1. **Global Deny by Default**: Any path not explicitly matched is denied (`allow read, write: if false;`).
2. **Verified Identity & Ownership**: Every write operation requires an authenticated, email-verified user (`request.auth != null && request.auth.token.email_verified == true`) whose `request.auth.uid` matches `{userId}` in `/users/{userId}` and the `userId` field in the payload.
3. **PII Isolation (Split Collection)**: `/users/{userId}` stores only non-PII academic profile metadata (`name`, `university`, `department`, `semester`, `rollNumber`, `bio`), while sensitive PII (`email`, notification flags) is isolated inside `/users/{userId}/private/info` and strictly readable/writable only by the owner (`isOwner(userId)`).
4. **Master Gate Relational Integrity**: Subcollections `/users/{userId}/tasks/{taskId}` and `/users/{userId}/supportTickets/{ticketId}` require that the parent `/users/{userId}` document exists (`exists(/databases/$(database)/documents/users/$(userId))`) and belongs to `request.auth.uid`.
5. **Strict Schema, Key Allowlists & Temporal Integrity**: Every `create` and `update` invokes `isValid[Entity](incoming(), userId)` enforcing `keys().hasAll(...)` and `keys().hasOnly(...)`, exact field types, string `.size()` bounds matching `firebase-blueprint.json`, immutable `userId` and `createdAt`, and server timestamp verification (`createdAt == request.time`, `updatedAt == request.time`).
6. **Terminal State Locking**: Once a `SupportTicket` reaches `status == 'resolved'`, no further updates are permitted.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Write**: Authenticated user with `email_verified: false` creating `/users/user_1`.
2. **Identity Spoofing on Task Create**: User `user_1` creating `/users/user_1/tasks/task_1` with `userId: "user_2"`.
3. **Cross-Tenant PII Read**: User `user_2` attempting `get` on `/users/user_1/private/info`.
4. **Shadow Field Injection on Profile Update**: User `user_1` updating `/users/user_1` with an extra key `isAdmin: true`.
5. **Orphaned Subcollection Task Creation**: User `user_99` creating `/users/user_99/tasks/task_1` when `/users/user_99` parent profile does not exist.
6. **Path ID Poisoning**: Creating `/users/user_1/tasks/invalid$id!with@spaces` that violates `^[a-zA-Z0-9_\-]+$`.
7. **Denial-of-Wallet String Overflow**: Creating a task with a 5,000-character `description` (exceeding `maxLength: 500`).
8. **Enum Violation on Task Category**: Creating a task with `category: "Hacking"` outside `['University', 'Assignments', 'Projects', 'Exams', 'Personal']`.
9. **Immutable Field Tampering**: Updating a task's `createdAt` or `userId` field after creation.
10. **Forged Client Timestamp**: Creating a task where `createdAt` is a past timestamp instead of `request.time`.
11. **Terminal State Bypass on Support Ticket**: Updating `/users/user_1/supportTickets/ticket_1` after `existing().status == 'resolved'`.
12. **Unauthorized List Scraping**: User `user_2` attempting `list` on `/users/user_1/tasks`.
